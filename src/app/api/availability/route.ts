import { NextResponse } from "next/server";
import { isAvailable, quote } from "@/lib/store";
import { PERIODS, type PeriodId } from "@/lib/types";

const OFFSET = "-03:00"; // America/Sao_Paulo (no DST since 2019)

/** GET /api/availability?suiteId=hidro&period=2h&date=2027-01-10 → hourly slots */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const suiteId = url.searchParams.get("suiteId") ?? "";
  const period = url.searchParams.get("period") as PeriodId;
  const date = url.searchParams.get("date") ?? "";
  if (!PERIODS[period] || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Parâmetros inválidos" }, { status: 400 });
  }
  try {
    const now = Date.now();
    const slots = Array.from({ length: 24 }, (_, h) => {
      const startsAt = new Date(`${date}T${String(h).padStart(2, "0")}:00:00${OFFSET}`);
      const { endsAt } = quote(suiteId, period, startsAt);
      return {
        startsAt: startsAt.toISOString(),
        available: startsAt.getTime() > now && isAvailable(suiteId, startsAt, endsAt),
      };
    });
    return NextResponse.json({ slots });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 404 });
  }
}
