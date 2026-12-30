"use server";

import { revalidatePath } from "next/cache";
import { confirmPayment, getBooking } from "@/lib/store";

/**
 * Demo shortcut: plays the role of the payment provider and fires the same
 * confirmation the real webhook (/api/webhooks/pix) would trigger.
 */
export async function simulatePixPayment(bookingId: string) {
  const booking = getBooking(bookingId);
  if (!booking) return "not_found" as const;
  const result = await confirmPayment(booking.pix.txid, booking.amountCents);
  revalidatePath(`/reserva/${bookingId}`);
  return result;
}
