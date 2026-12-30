# Direct Booking with Pix — demo

A working demo of the direct booking system I build for hospitality businesses: guests pick a room and a time slot, pay instantly with **Pix** (Brazil's instant payment network), and the booking is confirmed automatically by a **payment webhook**. No marketplace commission, no manual checking of payments.

> All data here is fictitious ("Hotel Aurora"). No real business, guest or payment is involved. The production version of this system has processed **over R$ 100k in bookings in 90 days**.

![Booking page](docs/booking.jpg)

| Pix payment | Staff dashboard |
| --- | --- |
| ![Pix payment](docs/pix.jpg) | ![Dashboard](docs/admin.jpg) |

## What it shows

- **Real-time availability** per room, with a cleaning buffer between stays.
- **No double booking, even under concurrency.** Twenty guests clicking the same slot at the same second get exactly one booking. In memory this is a serialised check-and-insert; in PostgreSQL it is an `EXCLUDE USING gist` constraint on the stay range ([db/schema.sql](db/schema.sql)).
- **Pix payment** with a valid BR Code payload (EMV + CRC16) and QR code.
- **Payment hold:** an unpaid booking holds the slot for 15 minutes, then releases it.
- **Idempotent webhook:** providers retry, so the same payment can arrive twice; it is confirmed once. Wrong amounts are rejected. The secret is checked in constant time.
- **Dashboard** with revenue, occupancy, pending payments and conversion.

## Stack

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Node.js · Zod · Vitest · PostgreSQL schema ready for Supabase.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # concurrency, buffer, webhook and Pix payload tests
```

Simulate the payment provider:

```bash
curl -X POST http://localhost:3000/api/webhooks/pix \
  -H "content-type: application/json" \
  -H "x-webhook-secret: demo-secret" \
  -d '{"txid":"<txid of a booking>","amountCents":14900}'
```

Or use the **"Simular pagamento (demo)"** button on the payment page.

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/availability?suiteId=&period=&date=` | Hourly slots for a room and date |
| `POST` | `/api/bookings` | Create a booking and a Pix charge (`409` if the slot was taken) |
| `GET` | `/api/bookings` | List bookings (admin) |
| `POST` | `/api/webhooks/pix` | Payment confirmation from the provider |

## From demo to production

The demo keeps data in memory so it runs with zero setup. In production the same rules move to the database ([db/schema.sql](db/schema.sql)): the overlap constraint, a scheduled job that expires unpaid holds, and a `confirm_pix_payment` function that locks the row. The Pix charge comes from the payment provider's API (I use Asaas), and confirmations also go to the guest on WhatsApp.

---

Built by **Wellyngton Carvalho**, full stack developer · [wcarvalho.dev](https://wcarvalho.dev) · [LinkedIn](https://www.linkedin.com/in/wellyngton-carvalho-dev) · contato@wcarvalho.dev

Need a booking system, WhatsApp automation or an API integration? Get in touch.
