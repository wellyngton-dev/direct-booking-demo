import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { confirmPayment } from "@/lib/store";

const schema = z.object({ txid: z.string().min(25).max(35), amountCents: z.number().int().positive() });

function validSecret(received: string | null) {
  const expected = process.env.PIX_WEBHOOK_SECRET ?? "demo-secret";
  if (!received || received.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

/**
 * Payment provider → us. Always answer 200 for events we understood,
 * even duplicates, so the provider stops retrying.
 */
export async function POST(req: Request) {
  if (!validSecret(req.headers.get("x-webhook-secret"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid payload" }, { status: 400 });

  const result = await confirmPayment(parsed.data.txid, parsed.data.amountCents);
  const status = result === "not_found" ? 404 : result === "amount_mismatch" ? 422 : 200;
  return NextResponse.json({ result }, { status });
}
