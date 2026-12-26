import { NextRequest, NextResponse } from 'next/server';

import { apiError } from '@/lib/api/errors';
import dbConnect from '@/lib/db';
import { reconcilePayPalOrder } from '@/lib/payments/order-payments';
import { getPayPalConfig, verifyWebhook } from '@/lib/payments/paypal';

export const dynamic = 'force-dynamic';

type PayPalEvent = {
  event_type?: string;
  resource?: { id?: string; supplementary_data?: { related_ids?: { order_id?: string } } };
};

/**
 * POST /api/payments/paypal/webhook
 * The signature is checked with PayPal, and the message is only used as a hint
 * to look: the payment state itself is always read back from PayPal.
 */
export async function POST(request: NextRequest) {
  const config = getPayPalConfig();
  const webhookId = process.env.PAYPAL_WEBHOOK_ID?.trim();
  if (!config || !webhookId) return apiError('Webhook is not configured', 503);

  let event: PayPalEvent;
  try {
    event = JSON.parse(await request.text());
  } catch {
    return apiError('Invalid JSON payload', 400);
  }

  try {
    if (!(await verifyWebhook(config, webhookId, request.headers, event))) {
      return apiError('Invalid webhook signature', 400);
    }
    const paypalOrderId = event.event_type?.startsWith('CHECKOUT.ORDER.')
      ? event.resource?.id
      : event.resource?.supplementary_data?.related_ids?.order_id;
    if (typeof paypalOrderId === 'string' && /^[A-Z0-9]{1,36}$/.test(paypalOrderId)) {
      await dbConnect();
      await reconcilePayPalOrder({ paypalOrderId });
    }
    return NextResponse.json({ received: true });
  } catch {
    // PayPal sends the message again after an error status.
    return apiError('Webhook could not be processed', 500);
  }
}
