import { randomUUID } from "node:crypto";
import { buildPixPayload, newTxid } from "./pix";
import { DEMO_GUESTS, SUITES } from "./seed";
import { ConflictError, PERIODS, type Booking, type PeriodId } from "./types";

/** Time the housekeeping team needs between two stays */
export const CLEANING_BUFFER_MIN = 30;
/** How long a pending (unpaid) booking holds the slot */
export const PAYMENT_WINDOW_MIN = 15;

const MIN = 60_000;

/**
 * Serialises writes so "check availability" and "insert booking" happen as one step.
 * Without it, two guests paying at the same second could both pass the check.
 * In Postgres the same guarantee comes from the EXCLUDE constraint in db/schema.sql.
 */
class Mutex {
  private tail: Promise<unknown> = Promise.resolve();
  run<T>(fn: () => T | Promise<T>): Promise<T> {
    const result = this.tail.then(fn);
    this.tail = result.catch(() => undefined);
    return result;
  }
}

type Db = { bookings: Map<string, Booking>; byTxid: Map<string, string>; mutex: Mutex };

function createDb(seed = true): Db {
  const db: Db = { bookings: new Map(), byTxid: new Map(), mutex: new Mutex() };
  if (seed) seedDemo(db);
  return db;
}

// One in-memory database per server process (survives hot reload in dev).
const g = globalThis as unknown as { __bookingDb?: Db };
let db: Db = (g.__bookingDb ??= createDb());

/** Test helper: start from an empty database */
export function resetStore(seed = false) {
  db = g.__bookingDb = createDb(seed);
}

export function getSuite(id: string) {
  return SUITES.find((s) => s.id === id);
}

export function quote(suiteId: string, period: PeriodId, startsAt: Date) {
  const suite = getSuite(suiteId);
  if (!suite) throw new Error("Suíte não encontrada");
  const endsAt = new Date(startsAt.getTime() + PERIODS[period].hours * 60 * MIN);
  return { suite, endsAt, amountCents: suite.prices[period] };
}

function expireStale(now = Date.now()) {
  for (const b of db.bookings.values()) {
    if (b.status === "pending" && Date.parse(b.expiresAt) <= now) b.status = "expired";
  }
}

const holdsSlot = (b: Booking) => b.status === "pending" || b.status === "paid";

/** Intervals that block new bookings, already widened by the cleaning buffer */
export function busyIntervals(suiteId: string) {
  expireStale();
  return [...db.bookings.values()]
    .filter((b) => b.suiteId === suiteId && holdsSlot(b))
    .map((b) => ({
      start: Date.parse(b.startsAt) - CLEANING_BUFFER_MIN * MIN,
      end: Date.parse(b.endsAt) + CLEANING_BUFFER_MIN * MIN,
    }));
}

export function isAvailable(suiteId: string, start: Date, end: Date) {
  const s = start.getTime();
  const e = end.getTime();
  return busyIntervals(suiteId).every((i) => e <= i.start || s >= i.end);
}

export type NewBooking = {
  suiteId: string;
  period: PeriodId;
  startsAt: Date;
  guestName: string;
  guestPhone: string;
};

export function createBooking(input: NewBooking): Promise<Booking> {
  return db.mutex.run(() => {
    const { endsAt, amountCents } = quote(input.suiteId, input.period, input.startsAt);
    if (input.startsAt.getTime() < Date.now() - 5 * MIN) throw new Error("Escolha um horário futuro");
    if (!isAvailable(input.suiteId, input.startsAt, endsAt)) throw new ConflictError();

    const now = new Date();
    const txid = newTxid();
    const booking: Booking = {
      id: randomUUID(),
      code: "AUR-" + txid.slice(0, 6).toUpperCase(),
      suiteId: input.suiteId,
      period: input.period,
      startsAt: input.startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      guestName: input.guestName.trim(),
      guestPhone: input.guestPhone.trim(),
      amountCents,
      status: "pending",
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + PAYMENT_WINDOW_MIN * MIN).toISOString(),
      pix: { txid, copyPaste: buildPixPayload({ txid, amountCents }) },
    };
    db.bookings.set(booking.id, booking);
    db.byTxid.set(txid, booking.id);
    return booking;
  });
}

export type PaymentResult = "confirmed" | "already_paid" | "not_found" | "amount_mismatch" | "expired";

/**
 * Called by the payment webhook. Idempotent: providers retry webhooks,
 * so the same txid can arrive more than once.
 */
export function confirmPayment(txid: string, amountCents: number): Promise<PaymentResult> {
  return db.mutex.run(() => {
    const id = db.byTxid.get(txid);
    const booking = id ? db.bookings.get(id) : undefined;
    if (!booking) return "not_found";
    if (booking.status === "paid") return "already_paid";
    if (booking.amountCents !== amountCents) return "amount_mismatch";
    expireStale();
    if (booking.status !== "pending") return "expired";
    booking.status = "paid";
    booking.paidAt = new Date().toISOString();
    return "confirmed";
  });
}

export function getBooking(id: string) {
  expireStale();
  return db.bookings.get(id);
}

export function listBookings() {
  expireStale();
  return [...db.bookings.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function dashboardStats(now = new Date()) {
  const all = listBookings();
  const paid = all.filter((b) => b.status === "paid");
  const sameDay = (iso: string) => new Date(iso).toDateString() === now.toDateString();
  const inHouse = paid.filter((b) => Date.parse(b.startsAt) <= now.getTime() && Date.parse(b.endsAt) > now.getTime());
  return {
    revenueTodayCents: paid.filter((b) => b.paidAt && sameDay(b.paidAt)).reduce((s, b) => s + b.amountCents, 0),
    bookingsToday: all.filter((b) => sameDay(b.startsAt) && holdsSlot(b)).length,
    pending: all.filter((b) => b.status === "pending").length,
    occupancy: Math.round((inHouse.length / SUITES.length) * 100),
    conversion: all.length ? Math.round((paid.length / all.length) * 100) : 0,
  };
}

function seedDemo(target: Db) {
  const hour = 60 * MIN;
  const base = new Date();
  base.setMinutes(0, 0, 0);
  const plan: [string, PeriodId, number, Booking["status"]][] = [
    ["standard", "4h", -2, "paid"],
    ["hidro", "2h", 1, "paid"],
    ["master", "12h", 5, "paid"],
    ["standard", "2h", 4, "pending"],
    ["hidro", "4h", -6, "expired"],
  ];
  plan.forEach(([suiteId, period, offsetH, status], i) => {
    const startsAt = new Date(base.getTime() + offsetH * hour);
    const { endsAt, amountCents } = quote(suiteId, period, startsAt);
    const txid = newTxid();
    const createdAt = new Date(Math.min(Date.now(), startsAt.getTime()) - 2 * hour);
    const [guestName, guestPhone] = DEMO_GUESTS[i % DEMO_GUESTS.length];
    const b: Booking = {
      id: randomUUID(),
      code: "AUR-" + txid.slice(0, 6).toUpperCase(),
      suiteId,
      period,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      guestName,
      guestPhone,
      amountCents,
      status,
      createdAt: createdAt.toISOString(),
      expiresAt: status === "pending" ? new Date(Date.now() + PAYMENT_WINDOW_MIN * MIN).toISOString() : createdAt.toISOString(),
      paidAt: status === "paid" ? new Date().toISOString() : undefined,
      pix: { txid, copyPaste: buildPixPayload({ txid, amountCents }) },
    };
    target.bookings.set(b.id, b);
    target.byTxid.set(txid, b.id);
  });
}
