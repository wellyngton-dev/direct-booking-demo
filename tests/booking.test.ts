import { beforeEach, describe, expect, it } from "vitest";
import { crc16, buildPixPayload } from "@/lib/pix";
import { CLEANING_BUFFER_MIN, confirmPayment, createBooking, getBooking, resetStore } from "@/lib/store";
import { ConflictError } from "@/lib/types";

const inHours = (h: number) => {
  const d = new Date(Date.now() + h * 3_600_000);
  d.setMinutes(0, 0, 0);
  return d;
};
const guest = { guestName: "Cliente Teste", guestPhone: "(11) 90000-0000" };

beforeEach(() => resetStore());

describe("double booking protection", () => {
  it("lets only one of 20 simultaneous requests take the same slot", async () => {
    const startsAt = inHours(3);
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () => createBooking({ suiteId: "hidro", period: "2h", startsAt, ...guest })),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(rejected.every((r) => r.reason instanceof ConflictError)).toBe(true);
  });

  it("respects the cleaning buffer between stays", async () => {
    const first = inHours(3);
    await createBooking({ suiteId: "standard", period: "2h", startsAt: first, ...guest });
    const tooSoon = new Date(first.getTime() + 2 * 3_600_000 + (CLEANING_BUFFER_MIN - 10) * 60_000);
    await expect(createBooking({ suiteId: "standard", period: "2h", startsAt: tooSoon, ...guest })).rejects.toThrow(ConflictError);
    const afterBuffer = new Date(first.getTime() + 2 * 3_600_000 + CLEANING_BUFFER_MIN * 60_000);
    await expect(createBooking({ suiteId: "standard", period: "2h", startsAt: afterBuffer, ...guest })).resolves.toBeTruthy();
  });

  it("allows the same time in a different suite", async () => {
    const startsAt = inHours(5);
    await createBooking({ suiteId: "hidro", period: "4h", startsAt, ...guest });
    await expect(createBooking({ suiteId: "master", period: "4h", startsAt, ...guest })).resolves.toBeTruthy();
  });
});

describe("pix webhook", () => {
  it("confirms once and treats retries as duplicates", async () => {
    const b = await createBooking({ suiteId: "master", period: "2h", startsAt: inHours(2), ...guest });
    expect(await confirmPayment(b.pix.txid, b.amountCents)).toBe("confirmed");
    expect(await confirmPayment(b.pix.txid, b.amountCents)).toBe("already_paid");
    expect(getBooking(b.id)?.status).toBe("paid");
  });

  it("rejects a payment with the wrong amount", async () => {
    const b = await createBooking({ suiteId: "master", period: "2h", startsAt: inHours(2), ...guest });
    expect(await confirmPayment(b.pix.txid, b.amountCents - 1)).toBe("amount_mismatch");
    expect(getBooking(b.id)?.status).toBe("pending");
  });
});

describe("pix payload", () => {
  it("computes CRC16-CCITT like the BR Code spec", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("ends with a valid checksum", () => {
    const payload = buildPixPayload({ txid: "a".repeat(26), amountCents: 14900 });
    expect(payload).toContain("5406149.00");
    expect(payload.slice(-4)).toBe(crc16(payload.slice(0, -4)));
  });
});
