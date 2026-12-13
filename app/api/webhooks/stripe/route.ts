import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import Stripe from 'stripe';
import { stripe } from '@/lib/stripe/server';
import { eq } from 'drizzle-orm';
import { db, orders, order_items, checkout_attempts } from '@/lib/db';
import { isUniqueViolation } from '@/lib/db/errors';
import { client as sanityClient } from '@/lib/sanity/client';
import { urlFor } from '@/lib/sanity/image-url';
import { resend, emailConfig } from '@/lib/resend/client';
import { generateCustomerConfirmationEmail } from '@/lib/resend/templates/customer-confirmation';
import { generateOwnerNotificationEmail } from '@/lib/resend/templates/owner-notification';
import { sendTelegramMessage } from '@/lib/telegram/client';
import { generateOrderNotificationMessage } from '@/lib/telegram/templates/order-notification';
import { generateOrderNumber } from '@/lib/order-number-generator';
import { findOrCreateClient, updateClientStats } from '@/lib/clients/utils';
import { emitNewOrderEvent } from '@/lib/events/production-events';
import { createRevenueFromOrder } from '@/lib/accounting/transactions';
import { sendPurchaseEvent } from '@/lib/meta-capi';
import { syncStripeRefunds } from '@/lib/orders/refunds';

/**
 * Batch-fetches product images from Sanity for a list of product IDs.
 * Returns a map of productId → array of resolved image URL strings.
 */
async function fetchProductImageUrls(productIds: string[]): Promise<Map<string, string[]>> {
  const uniqueIds = [...new Set(productIds.filter(Boolean))];
  if (uniqueIds.length === 0) return new Map();

  try {
    const products = await sanityClient.fetch<{ _id: string; images: any[] }[]>(
      `*[_type == "product" && _id in $ids]{ _id, images }`,
      { ids: uniqueIds }
    );

    const imageMap = new Map<string, string[]>();
    for (const product of products) {
      if (product.images?.length) {
        const urls = product.images
          .map((img: any) => {
            try { return urlFor(img).width(800).height(800).url(); } catch { return null; }
          })
          .filter((url): url is string => Boolean(url));
        if (urls.length) imageMap.set(product._id, urls);
      }
    }
    return imageMap;
  } catch (err) {
    console.error('Failed to fetch product images from Sanity:', err);
    return new Map();
  }
}

// Disable body parsing, need raw body for webhook signature verification
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const body = await request.text();
  const headersList = await headers();
  const signature = headersList.get('stripe-signature');

  if (!signature) {
    return NextResponse.json(
      { error: 'No signature provided' },
      { status: 400 }
    );
  }

  let event: Stripe.Event;

  try {
    // Verify webhook signature
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    
    if (!webhookSecret) {
      console.error('STRIPE_WEBHOOK_SECRET is not set');
      // In development, you might want to skip verification
      if (process.env.NODE_ENV === 'development') {
        console.warn('⚠️  Skipping webhook signature verification in development');
        event = JSON.parse(body);
      } else {
        throw new Error('STRIPE_WEBHOOK_SECRET is not set');
      }
    } else {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    }
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return NextResponse.json(
      { error: 'Webhook signature verification failed' },
      { status: 400 }
    );
  }

  // Handle the event
  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutSessionCompleted(session);
        break;
      }

      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentIntentSucceeded(paymentIntent);
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        console.log('Payment failed:', paymentIntent.id);
        // TODO: Handle payment failure (send email, update order status, etc.)
        break;
      }

      case 'charge.refunded': {
        // Refunds made in the Stripe Dashboard (the admin button records its
        // own; stripe_refund_id dedups the two).
        const charge = event.data.object as Stripe.Charge;
        const pi = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
        if (pi) {
          const added = await syncStripeRefunds(pi);
          console.log(`charge.refunded ${pi}: ${added} refund row(s) added`);
        }
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Error handling webhook event:', error);
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    );
  }
}

async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  console.log('Checkout session completed:', session.id);

  // Extract metadata
  const metadata = session.metadata || {};
  const orderItems = JSON.parse(metadata.orderItems || '[]');
  const deliveryFee = parseFloat(metadata.deliveryFee || '0');
  const deliveryRequiresContact = metadata.deliveryRequiresContact === 'true';

  // Use the actual amount charged by Stripe (post-discount, post-delivery)
  // session.amount_total is in cents, convert to CHF
  const subtotal = orderItems.reduce((sum: number, item: any) => {
    return sum + (item.unitPrice * item.quantity);
  }, 0);
  const discountAmount = parseFloat(metadata.discountAmount || '0');
  const totalAmount = session.amount_total != null
    ? session.amount_total / 100
    : subtotal - discountAmount + deliveryFee;

  try {
    // Determine if payment was successful
    // Stripe Checkout Session returns: 'paid', 'unpaid', 'no_payment_required'
    const isPaid = session.payment_status === 'paid' || session.payment_status === 'no_payment_required';

    // Generate order number based on delivery date
    let orderNumber: string | null = null;
    if (metadata.deliveryDate) {
      try {
        orderNumber = await generateOrderNumber(metadata.deliveryDate);
        console.log('Generated order number:', orderNumber);
      } catch (error) {
        console.error('Failed to generate order number:', error);
        // Continue without order number - it will be null but order creation will proceed
      }
    }

    // Find or create client (required for all orders)
    let clientId: string;
    try {
      const { client, isNew } = await findOrCreateClient(
        {
          name: metadata.customerName,
          email: metadata.customerEmail || null,
          phone: metadata.customerPhone || null,
          whatsapp: metadata.customerPhone || null,
        },
        'website'
      );
      clientId = client.id;
      console.log(`${isNew ? 'Created new' : 'Found existing'} client:`, clientId);
    } catch (clientError) {
      console.error('Failed to find/create client:', clientError);
      throw new Error('Failed to create or find client for this order');
    }

    // Reconstruct delivery address JSONB from flattened Stripe metadata
    const deliveryAddress = metadata.deliveryType === 'delivery' && metadata.deliveryAddressStreet
      ? {
          street: metadata.deliveryAddressStreet,
          city: metadata.deliveryAddressCity || '',
          postalCode: metadata.deliveryAddressPostalCode || '',
          country: metadata.deliveryAddressCountry || 'Switzerland'
        }
      : null;

    // Product images from Sanity for all catalog items
    const catalogProductIds = orderItems
      .map((item: any) => item.productId)
      .filter(Boolean) as string[];
    const productImageMap = await fetchProductImageUrls(catalogProductIds);

    const orderItemsData = orderItems.map((item: any) => ({
      order_number: orderNumber,
      delivery_type: metadata.deliveryType || null,
      delivery_date: metadata.deliveryDate || null,
      delivery_time: metadata.deliveryTime || null,
      product_id: item.productId,
      product_name: item.productName,
      product_image_urls: item.productId ? (productImageMap.get(item.productId) ?? null) : null,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      subtotal: item.unitPrice * item.quantity,
      selected_flavour: item.selectedFlavour || null,
      flavour_name: item.flavourName || null,
      weight_kg: item.weight_kg ?? item.weightKg ?? null,
      writing_on_cake: item.writingOnCake || null,
      customer_notes: metadata.specialInstructions || null,
      production_status: 'new',
    }));

    // Order and items in one transaction. stripe_session_id is unique, so a
    // retried webhook for a session we already stored stops here.
    let order;
    try {
      order = await db.transaction(async (tx) => {
        const [created] = await tx.insert(orders).values({
          stripe_session_id: session.id,
          stripe_payment_intent_id: session.payment_intent as string || null,
          client_id: clientId,
          paid: isPaid,
          payment_method: 'stripe',
          channel: 'website',
          order_number: orderNumber,
          total_amount: totalAmount,
          delivery_fee: deliveryFee,
          currency: 'chf',
          delivery_type: metadata.deliveryType || null,
          delivery_date: metadata.deliveryDate || null,
          delivery_time: metadata.deliveryTime || null,
          delivery_address: deliveryAddress,
          customer_notes: metadata.specialInstructions || null,
        }).returning();
        if (orderItemsData.length) {
          await tx.insert(order_items).values(orderItemsData.map((item: any) => ({ ...item, order_id: created.id })));
        }
        return created;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        console.log(`Session ${session.id} already has an order (webhook retry) — skipped`);
        return;
      }
      throw error;
    }

    console.log('Order created:', order.id);

    // Update client stats
    if (clientId) {
      try {
        await updateClientStats(clientId);
        console.log('Client stats updated');
      } catch (statsError) {
        console.error('Failed to update client stats:', statsError);
        // Non-critical error, continue
      }
    }

    console.log(`Created ${orderItemsData.length} order items`);

    // Create revenue transaction if order is paid
    if (isPaid) {
      try {
        await createRevenueFromOrder({
          orderId: order.id,
          orderNumber: order.order_number,
          customerName: metadata.customerName,
          totalAmount: totalAmount.toString(),
          currency: 'CHF',
          clientId: clientId,
          paymentMethod: 'card', // Stripe payment
          channel: 'website',
          createdAt: order.created_at ?? new Date().toISOString(),
        });
        console.log('Revenue transaction created for order');
      } catch (revenueError) {
        console.error('Failed to create revenue transaction:', revenueError);
        // Don't throw - order is already created, revenue can be added manually
      }
    }

    // Send server-side Purchase event to Meta Conversions API.
    // event_id = session.id deduplicates against the browser pixel event
    // fired on the success page, and protects against webhook retries.
    if (isPaid) {
      try {
        const nameParts = (metadata.customerName || '').trim().split(/\s+/);
        const firstName = nameParts[0] || null;
        const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : null;

        const capiResult = await sendPurchaseEvent({
          eventId: session.id,
          value: totalAmount,
          eventSourceUrl: `${process.env.NEXT_PUBLIC_APP_URL}/${metadata.locale || 'it'}/checkout/success`,
          email: metadata.customerEmail,
          phone: metadata.customerPhone,
          firstName,
          lastName,
          city: metadata.deliveryAddressCity,
          zipCode: metadata.deliveryAddressPostalCode,
          country: metadata.deliveryAddressCountry,
          fbp: metadata.fbp,
          fbc: metadata.fbc,
          clientIp: metadata.clientIp,
          clientUserAgent: metadata.clientUserAgent,
          contents: orderItems.map((item: any) => ({
            id: item.productId,
            quantity: item.quantity,
            item_price: item.unitPrice,
          })),
        });

        if (capiResult.success) {
          console.log('Meta CAPI Purchase event sent:', session.id);
        } else {
          console.error('Meta CAPI Purchase event failed:', capiResult.error);
        }
      } catch (capiError) {
        console.error('Error sending Meta CAPI Purchase event:', capiError);
        // Don't throw - tracking must never fail the webhook
      }
    }

    // Mark checkout attempt as converted
    try {
      await db.update(checkout_attempts)
        .set({ converted: true, order_id: order.id, converted_at: new Date().toISOString() })
        .where(eq(checkout_attempts.stripe_session_id, session.id));
      console.log('Checkout attempt marked as converted:', session.id);
    } catch (attemptError) {
      console.error('Error updating checkout attempt:', attemptError);
      // Don't throw - order creation succeeded, analytics update is not critical
    }

    // Send confirmation email to customer
    try {
      const customerEmail = generateCustomerConfirmationEmail({
        customerName: metadata.customerName,
        orderNumber: order.order_number || order.id.slice(0, 8).toUpperCase(),
        orderItems: orderItemsData,
        totalAmount,
        deliveryType: metadata.deliveryType,
        deliveryDate: metadata.deliveryDate || null,
        deliveryTime: metadata.deliveryTime || null,
        deliveryAddress,
        deliveryFee,
        deliveryRequiresContact,
        specialInstructions: metadata.specialInstructions || null,
        locale: metadata.locale || 'it',
      });

      await resend.emails.send({
        from: emailConfig.from,
        to: metadata.customerEmail,
        subject: customerEmail.subject,
        html: customerEmail.html,
      });

      console.log('Customer confirmation email sent');
    } catch (emailError) {
      console.error('Failed to send customer confirmation email:', emailError);
      // Don't throw - order is already created, email is not critical
    }

    // Small delay to respect rate limits (500ms between emails)
    await new Promise(resolve => setTimeout(resolve, 500));

    // Send notification to bakery owners (both email addresses in one request)
    try {
      const ownerEmail = generateOwnerNotificationEmail({
        orderNumber: order.order_number || order.id.slice(0, 8).toUpperCase(),
        customerName: metadata.customerName,
        customerEmail: metadata.customerEmail,
        customerPhone: metadata.customerPhone || null,
        orderItems: orderItemsData,
        totalAmount,
        deliveryType: metadata.deliveryType,
        deliveryDate: metadata.deliveryDate || null,
        deliveryTime: metadata.deliveryTime || null,
        deliveryAddress,
        specialInstructions: metadata.specialInstructions || null,
      });

      // Send ONE email to BOTH owner addresses (saves API requests)
      await resend.emails.send({
        from: emailConfig.from,
        to: emailConfig.ownerEmails, // Send to array of emails in single request
        subject: ownerEmail.subject,
        html: ownerEmail.html,
      });
      
      console.log(`Owner notification email sent to: ${emailConfig.ownerEmails.join(', ')}`);
    } catch (emailError) {
      console.error('Failed to send owner notification email:', emailError);
      // Don't throw - order is already created, email is not critical
    }

    // Send Telegram notification to owner
    try {
      const telegramMessage = generateOrderNotificationMessage({
        orderNumber: order.order_number || order.id.slice(0, 8).toUpperCase(),
        customerName: metadata.customerName,
        customerEmail: metadata.customerEmail,
        customerPhone: metadata.customerPhone || null,
        orderItems: orderItemsData,
        totalAmount,
        deliveryType: metadata.deliveryType,
        deliveryDate: metadata.deliveryDate || null,
        deliveryTime: metadata.deliveryTime || null,
        deliveryAddress,
        specialInstructions: metadata.specialInstructions || null,
      });

      await sendTelegramMessage({
        text: telegramMessage,
        parse_mode: 'HTML',
      });

      console.log('Owner Telegram notification sent');
    } catch (telegramError) {
      console.error('Failed to send Telegram notification:', telegramError);
      // Don't throw - order is already created, Telegram is not critical
    }

    // Emit SSE event for real-time production view updates
    try {
      emitNewOrderEvent({
        orderId: order.id,
        orderNumber: order.order_number || order.id.slice(0, 8).toUpperCase(),
        deliveryDate: metadata.deliveryDate || '',
        itemCount: orderItemsData.length,
      });
      console.log('SSE new_order event emitted');
    } catch (sseError) {
      console.error('Failed to emit SSE event:', sseError);
      // Don't throw - order is already created, SSE is not critical
    }

  } catch (error) {
    console.error('Error creating order in database:', error);
    throw error;
  }
}

async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  console.log('Payment intent succeeded:', paymentIntent.id);

  try {
    // Fetch the order first to get details for revenue transaction
    const order = await db.query.orders.findFirst({
      where: eq(orders.stripe_payment_intent_id, paymentIntent.id),
      with: { clients: { columns: { name: true } } },
    });

    if (!order) {
      console.error('Failed to fetch order: none for payment intent', paymentIntent.id);
      return;
    }

    // Mark order as paid
    await db.update(orders)
      .set({ paid: true, updated_at: new Date().toISOString() })
      .where(eq(orders.stripe_payment_intent_id, paymentIntent.id));

    console.log('Order marked as paid');

    // Create revenue transaction
    try {
      await createRevenueFromOrder({
        orderId: order.id,
        orderNumber: order.order_number,
        customerName: order.clients?.name || 'Неизвестный клиент',
        totalAmount: String(order.total_amount),
        currency: order.currency ?? 'CHF',
        clientId: order.client_id,
        paymentMethod: order.payment_method || 'card',
        channel: order.channel || 'website',
        createdAt: order.created_at ?? new Date().toISOString(),
      });
      console.log('Revenue transaction created for payment intent');
    } catch (revenueError) {
      console.error('Failed to create revenue transaction:', revenueError);
      // Don't throw - order is already marked as paid
    }
  } catch (error) {
    console.error('Error updating order payment status:', error);
  }
}

