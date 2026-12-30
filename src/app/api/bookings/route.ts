import { NextResponse } from "next/server";
import { z } from "zod";
import { createBooking, listBookings } from "@/lib/store";
import { ConflictError } from "@/lib/types";

const schema = z.object({
  suiteId: z.string().min(1),
  period: z.enum(["2h", "4h", "12h"]),
  startsAt: z.iso.datetime({ offset: true }),
  guestName: z.string().trim().min(3, "Informe o nome").max(80),
  guestPhone: z.string().trim().regex(/^\(?\d{2}\)?\s?9?\d{4}-?\d{4}$/, "Telefone inválido"),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" }, { status: 400 });
  }
  try {
    const booking = await createBooking({ ...parsed.data, startsAt: new Date(parsed.data.startsAt) });
    return NextResponse.json({ id: booking.id, code: booking.code }, { status: 201 });
  } catch (err) {
    if (err instanceof ConflictError) return NextResponse.json({ error: err.message }, { status: 409 });
    return NextResponse.json({ error: (err as Error).message }, { status: 422 });
  }
}

export async function GET() {
  // Demo: no auth. In production this sits behind the admin session.
  return NextResponse.json(listBookings().map(({ pix, guestPhone, ...b }) => b));
}
