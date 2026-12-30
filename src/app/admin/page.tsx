import Link from "next/link";
import { brl, dateTime, STATUS_LABEL } from "@/lib/format";
import { dashboardStats, getSuite, listBookings } from "@/lib/store";
import { PERIODS } from "@/lib/types";

export const dynamic = "force-dynamic";

export default function AdminPage() {
  const stats = dashboardStats();
  const bookings = listBookings();

  const cards = [
    ["Receita confirmada hoje", brl(stats.revenueTodayCents)],
    ["Reservas para hoje", String(stats.bookingsToday)],
    ["Aguardando Pix", String(stats.pending)],
    ["Ocupação agora", `${stats.occupancy}%`],
    ["Conversão em pagamento", `${stats.conversion}%`],
  ];

  return (
    <>
      <h1>Painel de reservas</h1>
      <p className="muted">Demo sem login. Em produção, esta página fica atrás da autenticação da equipe.</p>
      <div className="grid stats">
        {cards.map(([label, value]) => (
          <div key={label} className="card stat">
            <span className="muted">{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Código</th><th>Suíte</th><th>Período</th><th>Entrada</th><th>Hóspede</th><th>Valor</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b) => (
              <tr key={b.id}>
                <td><Link href={`/reserva/${b.id}`}>{b.code}</Link></td>
                <td>{getSuite(b.suiteId)?.name}</td>
                <td>{PERIODS[b.period].label}</td>
                <td>{dateTime(b.startsAt)}</td>
                <td>{b.guestName}</td>
                <td>{brl(b.amountCents)}</td>
                <td><span className={`badge ${b.status}`}>{STATUS_LABEL[b.status]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
