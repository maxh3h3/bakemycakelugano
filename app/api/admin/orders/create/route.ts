import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { supabaseAdmin } from '@/lib/supabase/server';
import { validateDeliveryAddress } from '@/lib/schemas/delivery';
import { findOrCreateClient } from '@/lib/clients/utils';
import { createOrder } from '@/lib/orders/create-order';
import { createRevenueFromOrder } from '@/lib/accounting/transactions';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminRole(['owner']);
    if (auth instanceof NextResponse) return auth;

    const body = await request.json();
    const {
      client_id: providedClientId, // Optional: pre-existing client ID for quick sales
      customer_name,
      customer_email,
      customer_phone,
      customer_ig_handle,
      delivery_date,
      delivery_time,
      delivery_type,
      delivery_address,
      customer_notes,
      payment_method,
      paid,
      channel,
      order_items,
      delivery_fee,
      is_immediate, // Flag for immediate sales from shelf
    } = body;

    // Validate required fields
    const missingFields = [];
    if (!customer_name) missingFields.push('customer_name');
    if (!delivery_date) missingFields.push('delivery_date');
    
    // Contact fields are now optional - no validation required
    
    if (missingFields.length > 0) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Missing required fields', 
          missingFields 
        },
        { status: 400 }
      );
    }

    // Validate order items
    if (!order_items || !Array.isArray(order_items) || order_items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'At least one order item is required' },
        { status: 400 }
      );
    }

    // Validate and sanitize delivery_fee
    const rawFee = typeof delivery_fee === 'number' ? delivery_fee : 0;
    if (rawFee < 0) {
      return NextResponse.json(
        { success: false, error: 'delivery_fee cannot be negative' },
        { status: 400 }
      );
    }
    const sanitizedDeliveryFee = Math.round(rawFee * 100) / 100;

    // Compute total server-side from items + delivery fee
    const itemsSubtotal = (order_items as any[]).reduce(
      (sum: number, item: any) => sum + (item.unit_price * item.quantity),
      0
    );
    const computedTotal = Math.round((itemsSubtotal + sanitizedDeliveryFee) * 100) / 100;

    // Validate delivery address for delivery orders
    const addressValidation = validateDeliveryAddress(delivery_type, delivery_address);
    if (!addressValidation.success) {
      return NextResponse.json(
        { success: false, error: addressValidation.error },
        { status: 400 }
      );
    }

    // Use provided client_id if available, otherwise find or create client
    let clientId: string;
    
    if (providedClientId) {
      // Verify the provided client exists
      const { data: existingClient, error: clientError } = await supabaseAdmin
        .from('clients')
        .select('id')
        .eq('id', providedClientId)
        .single();
      
      if (clientError || !existingClient) {
        return NextResponse.json(
          { success: false, error: 'Provided client_id does not exist' },
          { status: 400 }
        );
      }
      
      clientId = providedClientId;
      console.log('Using provided client:', clientId);
    } else {
      // Find or create client (required for all orders)
      try {
        const { client, isNew } = await findOrCreateClient(
          {
            name: customer_name,
            email: customer_email || null,
            phone: customer_phone || null,
            whatsapp: customer_phone || null,
            instagramHandle: customer_ig_handle || null,
          },
          channel
        );
        clientId = client.id;
        console.log(`${isNew ? 'Created new' : 'Found existing'} client:`, clientId);
      } catch (clientError) {
        console.error('Failed to find/create client:', clientError);
        return NextResponse.json(
          { success: false, error: 'Failed to create or find client for this order' },
          { status: 500 }
        );
      }
    }

    // Ensure we have a client_id before creating the order
    if (!clientId) {
      return NextResponse.json(
        { success: false, error: 'Failed to create or find client for this order' },
        { status: 500 }
      );
    }

    let order: any;
    let order_number: string;
    try {
      ({ order, orderNumber: order_number } = await createOrder({
        clientId,
        deliveryDate: delivery_date,
        deliveryTime: delivery_time || null,
        deliveryType: delivery_type,
        deliveryAddress: addressValidation.data ?? null,
        customerNotes: customer_notes || null,
        paymentMethod: payment_method || null,
        paid: paid || false,
        channel: channel || 'phone',
        totalAmount: computedTotal,
        deliveryFee: sanitizedDeliveryFee,
        items: order_items,
        isImmediate: Boolean(is_immediate),
      }));
    } catch (createError) {
      console.error('Error creating order:', createError);
      return NextResponse.json(
        { success: false, error: 'Failed to create order' },
        { status: 500 }
      );
    }

    // Create revenue transaction if order is paid
    if (paid) {
      try {
        await createRevenueFromOrder({
          orderId: (order as any).id,
          orderNumber: order_number,
          customerName: customer_name,
          totalAmount: computedTotal.toString(),
          currency: 'CHF',
          clientId: clientId,
          paymentMethod: payment_method || 'cash',
          channel: channel || 'phone',
          createdAt: (order as any).created_at,
        });
        console.log('Revenue transaction created for paid order');
      } catch (revenueError) {
        console.error('Failed to create revenue transaction:', revenueError);
        // Don't throw - order is already created, revenue can be added manually
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Order created successfully',
        order,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error in order creation:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

