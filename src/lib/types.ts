export type PeriodId = "2h" | "4h" | "12h";

export const PERIODS: Record<PeriodId, { label: string; hours: number }> = {
  "2h": { label: "2 horas", hours: 2 },
  "4h": { label: "4 horas", hours: 4 },
  "12h": { label: "Pernoite (12h)", hours: 12 },
};

export type Suite = {
  id: string;
  name: string;
  description: string;
  capacity: number;
  amenities: string[];
  /** Price per period, in cents (BRL) */
  prices: Record<PeriodId, number>;
};

export type BookingStatus = "pending" | "paid" | "expired" | "cancelled";

export type Booking = {
  id: string;
  code: string;
  suiteId: string;
  period: PeriodId;
  startsAt: string;
  endsAt: string;
  guestName: string;
  guestPhone: string;
  amountCents: number;
  status: BookingStatus;
  createdAt: string;
  /** A pending booking holds the slot until this moment */
  expiresAt: string;
  paidAt?: string;
  pix: { txid: string; copyPaste: string };
};

export class ConflictError extends Error {
  constructor(message = "Horário indisponível para esta suíte") {
    super(message);
    this.name = "ConflictError";
  }
}
