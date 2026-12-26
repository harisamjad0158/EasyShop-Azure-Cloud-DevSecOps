# PayPal

PayPal is off until you add credentials. Checkout then offers cash on delivery only.

| Mode | When | Money |
|---|---|---|
| Mock | `compose.test.yaml`, on this computer only | none |
| Sandbox | credentials are set (default) | PayPal test money |
| Live | credentials are set and `PAYPAL_ENVIRONMENT=live` | **real** |

## Set up the sandbox

1. Sign in at the [PayPal Developer Dashboard](https://developer.paypal.com/dashboard/), choose **Sandbox** and create an app.
2. Put the values into `.env.local`:

   ```dotenv
   PAYPAL_CLIENT_ID=...
   PAYPAL_CLIENT_SECRET=...
   PAYPAL_ENVIRONMENT=sandbox
   ```
3. Run `docker compose up -d app`. Pay with a sandbox **personal** account from the dashboard.
4. Optional webhook, which needs a public https address: `https://<your-domain>/api/payments/paypal/webhook` with the events
   `CHECKOUT.ORDER.APPROVED` and `PAYMENT.CAPTURE.COMPLETED`. Put its ID into `PAYPAL_WEBHOOK_ID`.

## How a payment works

1. The server creates the order with prices from the database and reserves the stock.
2. The server creates the PayPal order for that exact total. The customer approves it on PayPal.
3. The server captures the payment. The order is **paid** only when PayPal reports a completed capture with the same amount and currency.
4. If the customer cancels or PayPal declines, the order is cancelled and the stock returned. The cart is kept.
5. If the answer is lost, the order stays unpaid. **Check payment** or the webhook asks PayPal again.
6. A wrong amount, or money for a cancelled order, is marked **review** and never shown as paid.

EasyShop stores only the PayPal order ID and capture ID, never card details. An unpaid PayPal order keeps its stock reserved until it is cancelled.

## Status

Tested with the local stand-in. Sandbox and live are **pending** until credentials exist.
