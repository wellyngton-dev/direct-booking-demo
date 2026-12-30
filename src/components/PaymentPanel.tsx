"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { simulatePixPayment } from "@/app/reserva/[id]/actions";
import type { BookingStatus } from "@/lib/types";

type Props = { bookingId: string; status: BookingStatus; copyPaste: string; expiresAt: string };

export function PaymentPanel({ bookingId, status, copyPaste, expiresAt }: Props) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [left, setLeft] = useState(() => Date.parse(expiresAt) - Date.now());
  const [pending, startTransition] = useTransition();

  // While waiting for the Pix, poll the server: the webhook can land at any moment.
  useEffect(() => {
    if (status !== "pending") return;
    const tick = setInterval(() => setLeft(Date.parse(expiresAt) - Date.now()), 1000);
    const poll = setInterval(() => router.refresh(), 4000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [status, expiresAt, router]);

  if (status === "paid") {
    return <p>Pagamento confirmado. Enviamos os detalhes da reserva no seu WhatsApp.</p>;
  }
  if (status !== "pending" || left <= 0) {
    return <p className="error">O prazo de pagamento acabou e o horário foi liberado. Faça uma nova reserva.</p>;
  }

  const mm = String(Math.floor(left / 60000)).padStart(2, "0");
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");

  return (
    <div className="grid">
      <div className="muted">
        Pague em até <b>{mm}:{ss}</b> para garantir o horário. A confirmação é automática.
      </div>
      <input className="copy" readOnly value={copyPaste} onFocus={(e) => e.target.select()} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button
          className="btn"
          onClick={async () => {
            await navigator.clipboard.writeText(copyPaste);
            setCopied(true);
          }}
        >
          {copied ? "Copiado!" : "Copiar Pix copia e cola"}
        </button>
        <button
          className="btn ghost"
          disabled={pending}
          onClick={() => startTransition(async () => {
            await simulatePixPayment(bookingId);
            router.refresh();
          })}
        >
          {pending ? "Confirmando..." : "Simular pagamento (demo)"}
        </button>
      </div>
    </div>
  );
}
