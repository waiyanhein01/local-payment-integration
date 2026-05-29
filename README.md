# Myanmar KBZPay / 2C2P Payment Demo

Production-ready local payment integration template for a small Myanmar demo app using a 2C2P-style KBZPay payment token flow.

The important rule: the frontend success page never marks an order as paid. Orders move to `PAID` only after a verified backend callback or a verified transaction inquiry.

## What This Demo Provides

This project demonstrates a secure local payment architecture:

- A customer chooses a backend-defined product.
- The backend creates an order with `PENDING` status.
- The backend requests a 2C2P KBZPay payment token.
- The browser redirects to the provider deeplink or hosted payment URL.
- The success page only tells the customer that payment verification is pending.
- The backend updates the order only after a verified callback or verified inquiry.

This is a template for integrating official merchant documentation. It intentionally does not guess final production endpoints, encrypted payload formats, or provider-specific response fields beyond the common 2C2P-style shape.

## Stack

- Next.js App Router
- TypeScript
- Prisma
- PostgreSQL
- Tailwind CSS
- Zod
- jose for HS256 JWT signing and verification

## Project Structure

```text
src/
  app/
    page.tsx
    orders/page.tsx
    payment/success/page.tsx
    payment/failed/page.tsx
    api/payments/local/create/route.ts
    api/payments/local/callback/route.ts
    api/payments/local/inquiry/route.ts
  components/
    kbzpay-button.tsx
  lib/
    prisma.ts
    product.ts
    payments/
      types.ts
      local-payment.ts
      two-c-two-p-kbzpay.ts
      signature.ts
```

Important files:

- `src/app/api/payments/local/create/route.ts`: creates the local order and starts the provider payment.
- `src/app/api/payments/local/callback/route.ts`: receives provider server-to-server callbacks and updates orders after verification.
- `src/app/api/payments/local/inquiry/route.ts`: asks the provider for latest transaction status and syncs the order.
- `src/lib/payments/local-payment.ts`: provider switch. Currently supports `2C2P_KBZPAY`.
- `src/lib/payments/two-c-two-p-kbzpay.ts`: 2C2P KBZPay adapter with TODO markers for official merchant docs.
- `src/lib/payments/signature.ts`: stable HMAC helper plus `jose` HS256 JWT signing and verification helpers.

## 1. Install Dependencies

```bash
npm install
```

## 2. Configure `.env`

Create `.env` and fill in your local or sandbox values:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/payment_demo?schema=public"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

LOCAL_PAYMENT_PROVIDER="2C2P_KBZPAY"

TWO_C_TWO_P_MERCHANT_ID=""
TWO_C_TWO_P_SECRET_KEY=""
TWO_C_TWO_P_API_URL=""
TWO_C_TWO_P_PAYMENT_CHANNEL="DPAY"
```

Never expose `TWO_C_TWO_P_SECRET_KEY` with a `NEXT_PUBLIC_` prefix. It must stay server-side.

Environment variable notes:

- `DATABASE_URL`: PostgreSQL connection string used by Prisma.
- `NEXT_PUBLIC_APP_URL`: public base URL for frontend return URLs and callback URL construction. Use an HTTPS URL in production.
- `LOCAL_PAYMENT_PROVIDER`: must be `2C2P_KBZPAY`.
- `TWO_C_TWO_P_MERCHANT_ID`: merchant ID from 2C2P.
- `TWO_C_TWO_P_SECRET_KEY`: merchant signing/JWT secret. Keep it private.
- `TWO_C_TWO_P_API_URL`: payment token API URL from official merchant documentation.
- `TWO_C_TWO_P_PAYMENT_CHANNEL`: defaults to `DPAY` for KBZPay.

## 3. Run Prisma Migration

Make sure PostgreSQL is running and `DATABASE_URL` points to an existing database:

```bash
npm run prisma:migrate -- --name init
```

Regenerate the Prisma client after schema changes:

```bash
npm run prisma:generate
```

## 4. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## 5. Configure Backend Callback URL

In the provider dashboard, configure the backend server-to-server callback:

```text
https://your-domain.com/api/payments/local/callback
```

For local testing, expose the dev server with an HTTPS tunnel and use:

```text
https://your-tunnel-url/api/payments/local/callback
```

2C2P backend payment responses are server-to-server and should use HTTPS in production.

## 6. Sandbox vs Production

Use sandbox merchant ID, secret key, API URL, and payment channel while developing. Move to production credentials only after KBZPay / 2C2P merchant approval is complete.

KBZ DirectPay normally requires merchant approval, a corporate bank account, merchant agreement, SLA, merchant setup form, and an HTTPS website. This template targets KBZPay through a 2C2P-style payment token flow, not a guessed DirectPay production integration.

## 7. Database Model

The main table is `Order`:

```prisma
model Order {
  id                    String   @id @default(cuid())
  invoiceNo             String   @unique
  productName           String
  totalAmount           Int
  currency              String   @default("MMK")
  status                String   @default("PENDING") // PENDING, PAID, FAILED, CANCELLED
  paymentProvider       String   @default("2C2P_KBZPAY")
  paymentToken          String?
  paymentTransactionId  String?
  paymentReference      String?
  providerResponseCode  String?
  providerResponseDesc  String?
  rawProviderResponse   Json?
  paidAt                DateTime?
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
}
```

`totalAmount` is stored as an integer. For `MMK`, this template treats the amount as a zero-decimal currency amount, so `50000` means `50,000 MMK`.

## 8. Payment Flow

1. `/` shows the backend-defined Premium Plan for `50,000 MMK`.
2. Clicking “Pay with KBZPay” calls `POST /api/payments/local/create`.
3. The backend creates an `Order` with `PENDING` status and a unique `invoiceNo`.
4. The 2C2P KBZPay adapter sends a payment token request with fields such as `merchantID`, `invoiceNo`, `description`, `amount`, `currencyCode`, `nonceStr`, and `paymentChannel: ["DPAY"]`.
5. The API stores `paymentToken` and the raw provider response, then returns `deeplink` or `redirectUrl`.
6. The frontend redirects the user to the payment URL.
7. `/payment/success` only says payment is being verified.
8. `POST /api/payments/local/callback` verifies the provider JWT/signature before updating the order.
9. `POST /api/payments/local/inquiry` calls provider inquiry, verifies the response, and syncs the latest order status.

## 9. API Reference

### `POST /api/payments/local/create`

Starts a local payment.

Request body: none.

The route does not trust product name, price, or currency from the frontend. It uses the backend-defined Premium Plan from `src/lib/product.ts`.

Successful response:

```json
{
  "orderId": "cm...",
  "invoiceNo": "INV-20260529101000-ABC12345",
  "paymentToken": "provider-token",
  "redirectUrl": "https://provider.example/pay",
  "deeplink": "kbzpay://..."
}
```

The frontend uses `deeplink` first when present, then falls back to `redirectUrl`.

### `POST /api/payments/local/callback`

Receives the provider backend callback.

Expected callback shape depends on official 2C2P merchant documentation. The adapter currently supports a common JWT envelope such as:

```json
{
  "payload": "HS256.jwt.from.provider"
}
```

It also includes a fallback HMAC signature parser for local development and documentation replacement:

```json
{
  "invoiceNo": "INV-20260529101000-ABC12345",
  "status": "SUCCESS",
  "transactionId": "TXN-123",
  "referenceNo": "REF-123",
  "amount": 50000,
  "currencyCode": "MMK",
  "signature": "hex-hmac"
}
```

The callback route:

- rejects invalid callback signatures with `400`;
- returns `404` when the order does not exist;
- returns success immediately when the order is already `PAID`;
- compares callback amount and currency before marking an order as `PAID`;
- stores transaction ID, reference number, response code, response description, raw provider response, and `paidAt`.

### `POST /api/payments/local/inquiry`

Synchronizes an order by asking the provider for current payment status.

Request body:

```json
{
  "orderId": "cm..."
}
```

or:

```json
{
  "invoiceNo": "INV-20260529101000-ABC12345"
}
```

Successful response:

```json
{
  "invoiceNo": "INV-20260529101000-ABC12345",
  "orderId": "cm...",
  "status": "PAID",
  "paymentProvider": "2C2P_KBZPAY",
  "paymentTransactionId": "TXN-123",
  "paymentReference": "REF-123"
}
```

Inquiry is useful when a callback is delayed, missed, or retried by the provider.

## 10. Security Rules

- Do not trust the frontend amount, product name, currency, order status, or transaction status.
- Do not expose merchant secrets to the browser.
- Use `NEXT_PUBLIC_` only for values that are safe to send to the frontend.
- Keep the order `PENDING` after frontend redirect/success.
- Verify provider callback JWT/signature before updating the database.
- Make callback processing idempotent.
- Compare callback or inquiry amount and currency against the local order before setting `PAID`.
- Store raw provider responses for debugging, but do not log merchant secrets.
- Use HTTPS for production callback URLs.
- Rotate merchant secrets if they are exposed.

## 11. Provider TODOs

Official merchant documentation must be applied in these sections before production:

- [src/lib/payments/two-c-two-p-kbzpay.ts](src/lib/payments/two-c-two-p-kbzpay.ts): payment token endpoint, request JWT/envelope, callback JWT field names, inquiry endpoint, exact response fields, and replay protection.
- [src/lib/payments/signature.ts](src/lib/payments/signature.ts): keep HS256 JWT helpers only if they match the official merchant callback/inquiry format.

Do not guess production endpoints or signature formats. The adapter is intentionally isolated so the exact 2C2P/KBZPay merchant contract can replace the TODO sections cleanly.

## 12. Manual Testing Checklist

1. Start PostgreSQL.
2. Set `DATABASE_URL` and provider sandbox environment variables.
3. Run `npm run prisma:migrate`.
4. Run `npm run dev`.
5. Open `/` and click “Pay with KBZPay”.
6. Confirm a `PENDING` order is created.
7. Complete or simulate provider payment.
8. Confirm `/payment/success` does not update the order.
9. Send a valid provider callback or run inquiry.
10. Confirm the order changes to `PAID`, `FAILED`, or `CANCELLED` only after backend verification.

## 13. Production Readiness Notes

Before going live:

- Replace every `TODO(2C2P merchant docs)` section with official merchant documentation.
- Confirm whether 2C2P sends signed JWT, encrypted JWT, plain signed JSON, or another envelope.
- Confirm exact success response code values.
- Confirm amount formatting for `MMK`.
- Confirm callback retry behavior and expected acknowledgement response.
- Confirm transaction inquiry endpoint and response signature verification.
- Configure an HTTPS production callback URL in the provider dashboard.
- Store credentials in your deployment platform's secret manager.
- Add monitoring for failed callbacks, provider API failures, and orders stuck in `PENDING`.
