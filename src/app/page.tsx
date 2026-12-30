import { BookingForm } from "@/components/BookingForm";
import { SUITES } from "@/lib/seed";

export default function Home() {
  return (
    <>
      <h1>Reserve direto, pague no Pix</h1>
      <p className="muted">
        Disponibilidade em tempo real, confirmação automática do pagamento e nenhuma comissão para intermediários.
      </p>
      <BookingForm suites={SUITES} />
    </>
  );
}
