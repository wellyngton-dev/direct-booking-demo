import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { PaymentPanel } from "@/components/PaymentPanel";
import { brl, dateTime, STATUS_LABEL } from "@/lib/format";
import { getBooking, getSuite } from "@/lib/store";
import { PERIODS } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const booking = getBooking(id);
  if (!booking) notFound();
  const suite = getSuite(booking.suiteId)!;
  const qr = booking.status === "pending" ? await QRCode.toDataURL(booking.pix.copyPaste, { margin: 1, width: 480 }) : null;

  return (
    <>
      <h1>Reserva {booking.code}</h1>
      <p>
        <span className={`badge ${booking.status}`}>{STATUS_LABEL[booking.status]}</span>
      </p>
      <div className="card pay">
        <div>
          {qr ? (
            <img className="qr" src={qr} alt="QR Code Pix" />
          ) : (
            <div className="card" style={{ textAlign: "center", fontSize: 48 }}>
              {booking.status === "paid" ? "✅" : "⌛"}
            </div>
          )}
        </div>
        <div className="grid">
          <div>
            <h2>{suite.name}</h2>
            <div className="muted">
              {PERIODS[booking.period].label} · entrada {dateTime(booking.startsAt)} · saída {dateTime(booking.endsAt)}
            </div>
            <div className="price" style={{ fontSize: 24, marginTop: 6 }}>{brl(booking.amountCents)}</div>
          </div>
          <PaymentPanel
            bookingId={booking.id}
            status={booking.status}
            copyPaste={booking.pix.copyPaste}
            expiresAt={booking.expiresAt}
          />
        </div>
      </div>
    </>
  );
}
