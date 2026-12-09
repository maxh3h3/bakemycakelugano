/**
 * Order refunds.
 *
 * A refund is an expense row in financial_transactions (category 'refund',
 * source_type 'refund', source_id = order id). The order's revenue row is
 * never touched, and `orders.paid` stays true: money did come in, and some
 * of it went back out.
 *
 * Stripe orders are refunded through the Stripe API; cash/TWINT/bank orders
 * are only recorded (the money goes back by hand). Refunds made in the Stripe
 * Dashboard arrive through the webhook (charge.refunded) → syncStripeRefunds.
 * stripe_refund_id is UNIQUE, so the button and the webhook can race safely.
 */

import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe/server';
import { supabaseAdmin } from '@/lib/supabase/server';

const db = supabaseAdmin as any;

/** Stripe refund states that mean the money is (or will be) back with the customer. */
const LIVE_STRIPE_STATUSES = new Set(['succeeded', 'pending', 'requires_action']);

export interface RefundRow {
  id: string;
  date: string;
  amount: number;
  description: string;
  stripe_refund_id: string | null;
  created_at: string;
}

export interface RefundState {
  orderId: string;
  paid: boolean;
  viaStripe: boolean;
  total: number;
  refunded: number;
  /** What can still be refunded, in CHF. */
  refundable: number;
  refunds: RefundRow[];
}

interface OrderForRefund {
  id: string;
  order_number: string | null;
  total_amount: string | number;
  paid: boolean | null;
  payment_method: string | null;
  stripe_payment_intent_id: string | null;
  client_id: string | null;
  clients: { name: string | null } | null;
}

const toCents = (chf: number | string) => Math.round(Number(chf) * 100);
const toChf = (cents: number) => cents / 100;

/** Today's date in Lugano, YYYY-MM-DD. */
function luganoToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date());
}

function luganoDate(unixSeconds: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(
    new Date(unixSeconds * 1000)
  );
}

async function loadOrder(orderId: string): Promise<OrderForRefund | null> {
  const { data } = await db
    .from('orders')
    .select('id, order_number, total_amount, paid, payment_method, stripe_payment_intent_id, client_id, clients(name)')
    .eq('id', orderId)
    .single();
  return data ?? null;
}

async function loadRefunds(orderId: string): Promise<RefundRow[]> {
  const { data } = await db
    .from('financial_transactions')
    .select('id, date, amount, description, stripe_refund_id, created_at')
    .eq('source_type', 'refund')
    .eq('source_id', orderId)
    .order('created_at', { ascending: true });
  return (data ?? []).map((r: any) => ({ ...r, amount: Number(r.amount) }));
}

/** Cents Stripe will still let us refund on this payment. */
async function stripeRefundableCents(paymentIntentId: string): Promise<number> {
  const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
  const refunds = await stripe.refunds.list({ payment_intent: paymentIntentId, limit: 100 });
  const out = refunds.data
    .filter((r: Stripe.Refund) => LIVE_STRIPE_STATUSES.has(r.status ?? ''))
    .reduce((sum: number, r: Stripe.Refund) => sum + r.amount, 0);
  return Math.max(0, pi.amount_received - out);
}

export async function getRefundState(orderId: string): Promise<RefundState | null> {
  const order = await loadOrder(orderId);
  if (!order) return null;

  const refunds = await loadRefunds(orderId);
  const refundedCents = refunds.reduce((s, r) => s + toCents(r.amount), 0);
  const totalCents = toCents(order.total_amount);
  let refundableCents = Math.max(0, totalCents - refundedCents);

  const viaStripe = Boolean(order.stripe_payment_intent_id);
  if (viaStripe && stripe) {
    // Stripe is the authority on what it can still pay back (the order total
    // may have been edited in the admin after checkout).
    try {
      refundableCents = Math.min(refundableCents, await stripeRefundableCents(order.stripe_payment_intent_id!));
    } catch (err) {
      console.error('Stripe refundable lookup failed:', err);
    }
  }

  return {
    orderId,
    paid: Boolean(order.paid),
    viaStripe,
    total: toChf(totalCents),
    refunded: toChf(refundedCents),
    refundable: order.paid ? toChf(refundableCents) : 0,
    refunds,
  };
}

function describe(order: OrderForRefund, reason: string | null): string {
  const who = order.clients?.name || 'Неизвестный клиент';
  const base = order.order_number ? `Возврат · заказ #${order.order_number} - ${who}` : `Возврат - ${who}`;
  return reason ? `${base} · ${reason}` : base;
}

/** Insert one refund row. A row with the same stripe_refund_id is left alone. */
async function insertRefundRow(params: {
  order: OrderForRefund;
  amountCents: number;
  date: string;
  reason: string | null;
  stripeRefundId: string | null;
  paymentMethod: string | null;
}) {
  const row = {
    type: 'expense',
    date: params.date,
    amount: toChf(params.amountCents).toFixed(2),
    currency: 'CHF',
    description: describe(params.order, params.reason),
    source_type: 'refund',
    source_id: params.order.id,
    client_id: params.order.client_id,
    payment_method: params.paymentMethod,
    channel: null,
    expense_category: 'refund',
    receipt_url: null,
    stripe_refund_id: params.stripeRefundId,
  };

  if (params.stripeRefundId) {
    const { error } = await db
      .from('financial_transactions')
      .upsert(row, { onConflict: 'stripe_refund_id', ignoreDuplicates: true });
    if (error) throw new Error(`Не удалось записать возврат: ${error.message}`);
  } else {
    const { error } = await db.from('financial_transactions').insert(row);
    if (error) throw new Error(`Не удалось записать возврат: ${error.message}`);
  }
}

export class RefundError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/**
 * Refund `amount` CHF on an order: through Stripe when the order was paid
 * there, otherwise a ledger record of money returned by hand.
 */
export async function refundOrder(params: {
  orderId: string;
  amount: number;
  reason: string | null;
}): Promise<RefundState> {
  const order = await loadOrder(params.orderId);
  if (!order) throw new RefundError('Заказ не найден', 404);
  if (!order.paid) throw new RefundError('Заказ не оплачен — возвращать нечего');

  const amountCents = toCents(params.amount);
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    throw new RefundError('Сумма возврата должна быть больше нуля');
  }

  const state = await getRefundState(order.id);
  const refundableCents = toCents(state?.refundable ?? 0);
  if (amountCents > refundableCents) {
    throw new RefundError(`Можно вернуть не больше CHF ${toChf(refundableCents).toFixed(2)}`);
  }

  const reason = params.reason?.trim() || null;

  if (order.stripe_payment_intent_id) {
    if (!stripe) throw new RefundError('Stripe не настроен на сервере', 500);
    let refund: Stripe.Refund;
    try {
      refund = await stripe.refunds.create(
        {
          payment_intent: order.stripe_payment_intent_id,
          amount: amountCents,
          metadata: { order_id: order.id, order_number: order.order_number ?? '', reason: reason ?? '' },
        },
        // Same order + amount + already-refunded total = same request: a
        // double click can't refund twice.
        { idempotencyKey: `refund-${order.id}-${amountCents}-${toCents(state?.refunded ?? 0)}` }
      );
    } catch (err: any) {
      throw new RefundError(`Stripe отказал: ${err?.message ?? 'неизвестная ошибка'}`, 502);
    }
    if (!LIVE_STRIPE_STATUSES.has(refund.status ?? '')) {
      throw new RefundError(`Stripe вернул статус «${refund.status}» — деньги не отправлены`, 502);
    }
    await insertRefundRow({
      order,
      amountCents: refund.amount,
      date: luganoToday(),
      reason,
      stripeRefundId: refund.id,
      paymentMethod: 'stripe',
    });
  } else {
    await insertRefundRow({
      order,
      amountCents,
      date: luganoToday(),
      reason,
      stripeRefundId: null,
      paymentMethod: order.payment_method ?? null,
    });
  }

  return (await getRefundState(order.id))!;
}

/**
 * Record every live Stripe refund on a payment that the ledger doesn't have
 * yet (refunds made in the Stripe Dashboard). Called from the webhook.
 */
export async function syncStripeRefunds(paymentIntentId: string): Promise<number> {
  const { data: order } = await db
    .from('orders')
    .select('id, order_number, total_amount, paid, payment_method, stripe_payment_intent_id, client_id, clients(name)')
    .eq('stripe_payment_intent_id', paymentIntentId)
    .maybeSingle();
  if (!order) {
    console.log(`Refund for unknown payment ${paymentIntentId} — no order, skipped`);
    return 0;
  }

  const refunds = await stripe.refunds.list({ payment_intent: paymentIntentId, limit: 100 });
  let added = 0;
  for (const r of refunds.data as Stripe.Refund[]) {
    if (!LIVE_STRIPE_STATUSES.has(r.status ?? '')) continue;
    const { data: existing } = await db
      .from('financial_transactions')
      .select('id')
      .eq('stripe_refund_id', r.id)
      .maybeSingle();
    if (existing) continue;
    await insertRefundRow({
      order,
      amountCents: r.amount,
      date: luganoDate(r.created),
      reason: r.metadata?.reason || 'Stripe Dashboard',
      stripeRefundId: r.id,
      paymentMethod: 'stripe',
    });
    added++;
  }
  return added;
}
