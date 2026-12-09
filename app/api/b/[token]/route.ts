import { NextRequest, NextResponse } from 'next/server';
import { findBusinessByToken, validateOrder } from '@/lib/business-orders/portal';
import { createOrder } from '@/lib/orders/create-order';
import { sendTelegramMessage } from '@/lib/telegram/client';
import { generateOrderNotificationMessage } from '@/lib/telegram/templates/order-notification';
import { resend, emailConfig } from '@/lib/resend/client';
import { generateCustomerConfirmationEmail } from '@/lib/resend/templates/customer-confirmation';

// POST /api/b/<token> — a business places an order from its private page.
// Unpaid, delivery, no fee, straight into production. No way to cancel here.

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// A retry of the same submit (flaky phone network) must not make a second
// order. The page sends one requestId per attempt; one Railway instance, so
// memory is enough.
const recent = new Map<string, { at: number; orderNumber: string }>();
const RECENT_MS = 15 * 60 * 1000;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const business = await findBusinessByToken(token);
  if (!business) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }

  const now = Date.now();
  for (const [key, v] of recent) if (now - v.at > RECENT_MS) recent.delete(key);
  const requestId = typeof body?.requestId === 'string' ? `${business.id}:${body.requestId.slice(0, 64)}` : null;
  const seen = requestId ? recent.get(requestId) : undefined;
  if (seen) return NextResponse.json({ success: true, orderNumber: seen.orderNumber });

  const order = validateOrder(body, business.priceList);
  if ('error' in order) return NextResponse.json({ error: order.error }, { status: 400 });

  let orderNumber: string;
  try {
    ({ orderNumber } = await createOrder({
      clientId: business.id,
      deliveryDate: order.deliveryDate,
      deliveryType: 'delivery',
      deliveryAddress: null, // Irina knows where each business is
      customerNotes: order.notes,
      paid: false,
      channel: 'business_link',
      totalAmount: order.total,
      deliveryFee: 0,
      items: order.items,
    }));
  } catch (error) {
    console.error('Business order failed:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
  if (requestId) recent.set(requestId, { at: now, orderNumber });

  // Notifications never fail the order: it is already in production.
  try {
    await sendTelegramMessage({
      text: generateOrderNotificationMessage({
        orderNumber,
        customerName: `${escapeHtml(business.name)} (🔗 ссылка, не оплачен)`,
        customerEmail: escapeHtml(business.email || '—'),
        customerPhone: business.phone ? escapeHtml(business.phone) : null,
        orderItems: order.items,
        totalAmount: order.total,
        deliveryType: 'delivery',
        deliveryDate: order.deliveryDate,
        specialInstructions: order.notes ? escapeHtml(order.notes) : null,
      }),
    });
  } catch (error) {
    console.error('Business order Telegram failed:', error);
  }

  if (business.email) {
    try {
      const email = generateCustomerConfirmationEmail({
        customerName: escapeHtml(business.name),
        orderNumber,
        orderItems: order.items,
        totalAmount: order.total,
        deliveryType: 'delivery',
        deliveryDate: order.deliveryDate,
        deliveryFee: 0,
        specialInstructions: order.notes ? escapeHtml(order.notes) : null,
        locale: body?.locale === 'en' ? 'en' : 'it',
      });
      await resend.emails.send({
        from: emailConfig.from,
        to: business.email,
        subject: email.subject,
        html: email.html,
      });
    } catch (error) {
      console.error('Business order confirmation email failed:', error);
    }
  }

  return NextResponse.json({ success: true, orderNumber });
}
