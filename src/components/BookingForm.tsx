"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { brl, time } from "@/lib/format";
import { PERIODS, type PeriodId, type Suite } from "@/lib/types";

type Slot = { startsAt: string; available: boolean };

const todayInSaoPaulo = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export function BookingForm({ suites }: { suites: Suite[] }) {
  const router = useRouter();
  const [suiteId, setSuiteId] = useState(suites[0].id);
  const [period, setPeriod] = useState<PeriodId>("2h");
  const [date, setDate] = useState(todayInSaoPaulo);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const suite = suites.find((s) => s.id === suiteId)!;

  useEffect(() => {
    const ctrl = new AbortController();
    setStartsAt(null);
    fetch(`/api/availability?suiteId=${suiteId}&period=${period}&date=${date}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => setSlots(d.slots ?? []))
      .catch(() => {});
    return () => ctrl.abort();
  }, [suiteId, period, date, refresh]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!startsAt) return setError("Escolha um horário");
    setLoading(true);
    setError("");
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ suiteId, period, startsAt, guestName, guestPhone }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error);
      if (res.status === 409) setRefresh((n) => n + 1); // someone else took the slot: reload availability
      return;
    }
    router.push(`/reserva/${data.id}`);
  }

  return (
    <>
      <div className="grid suites">
        {suites.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`card suite ${s.id === suiteId ? "selected" : ""}`}
            onClick={() => setSuiteId(s.id)}
          >
            <h3>{s.name}</h3>
            <div className="muted">{s.description}</div>
            <div className="tags">
              {s.amenities.map((a) => (
                <span key={a} className="tag">{a}</span>
              ))}
            </div>
            <span className="price">a partir de {brl(s.prices["2h"])}</span>
          </button>
        ))}
      </div>

      <form className="card form" onSubmit={submit}>
        <h2>{suite.name}</h2>
        <div className="row">
          <label>
            Período
            <select value={period} onChange={(e) => setPeriod(e.target.value as PeriodId)}>
              {(Object.keys(PERIODS) as PeriodId[]).map((p) => (
                <option key={p} value={p}>
                  {PERIODS[p].label} · {brl(suite.prices[p])}
                </option>
              ))}
            </select>
          </label>
          <label>
            Data
            <input type="date" value={date} min={todayInSaoPaulo()} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>

        <label>
          Horário de entrada
          <div className="slots">
            {slots.map((s) => (
              <button
                key={s.startsAt}
                type="button"
                disabled={!s.available}
                className={`slot ${startsAt === s.startsAt ? "active" : ""}`}
                onClick={() => setStartsAt(s.startsAt)}
              >
                {time(s.startsAt)}
              </button>
            ))}
          </div>
        </label>

        <div className="row">
          <label>
            Nome
            <input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Seu nome" required />
          </label>
          <label>
            WhatsApp
            <input value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} placeholder="(11) 91234-5678" required />
          </label>
        </div>

        {error && <div className="error">{error}</div>}

        <div className="summary">
          <div>
            <div className="muted">Total</div>
            <div className="price" style={{ fontSize: 22 }}>{brl(suite.prices[period])}</div>
          </div>
          <button className="btn" disabled={loading || !startsAt}>
            {loading ? "Reservando..." : "Reservar e pagar com Pix"}
          </button>
        </div>
      </form>
    </>
  );
}
