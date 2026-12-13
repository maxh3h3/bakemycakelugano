import { eq, ilike, or, sql } from 'drizzle-orm';
import { db, clients, orders } from '@/lib/db';
import type { ClientRow } from '@/lib/db/rows';

type Client = ClientRow;

/**
 * Contact information for finding or creating a client
 */
export interface ClientContactInfo {
  name: string;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  instagramHandle?: string | null;
  preferredContact?: 'email' | 'phone' | 'whatsapp' | 'instagram' | null;
  notes?: string | null;
}

/**
 * Result of findOrCreateClient operation
 */
export interface FindOrCreateClientResult {
  client: Client;
  isNew: boolean;
}

/**
 * Search result for client autocomplete
 */
export interface ClientSearchResult {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  instagramHandle: string | null;
  preferredContact: string | null;
  totalOrders: number;
  totalSpent: string;
  lastOrderDate: string | null;
}

/**
 * Infer preferred contact method from order channel
 */
export function inferPreferredContact(
  channel: string | null,
  contactInfo: ClientContactInfo
): 'email' | 'phone' | 'whatsapp' | 'instagram' | null {
  // If already specified, use it
  if (contactInfo.preferredContact) {
    return contactInfo.preferredContact;
  }

  // Infer from channel
  switch (channel) {
    case 'instagram':
      return 'instagram';
    case 'email':
      return 'email';
    case 'whatsapp':
      return 'whatsapp';
    case 'phone':
    case 'walk_in':
      return contactInfo.phone ? 'phone' : null;
    default:
      // Fallback: prefer email, then phone, then instagram
      if (contactInfo.email) return 'email';
      if (contactInfo.phone) return 'phone';
      if (contactInfo.instagramHandle) return 'instagram';
      return null;
  }
}

/**
 * Find existing client by email or phone, or create a new one
 * Matches by email (case-insensitive) or phone number
 */
export async function findOrCreateClient(
  contactInfo: ClientContactInfo,
  channel?: string | null
): Promise<FindOrCreateClientResult> {
  const { name, email, phone, whatsapp, instagramHandle, notes } = contactInfo;

  // Contact methods are now optional - only name is required

  try {
    // Step 1: Try to find existing client by email (case-insensitive) or phone
    let existingClient: Client | null = null;

    if (email) {
      const [row] = await db.select().from(clients)
        .where(sql`lower(${clients.email}) = lower(${email})`)
        .limit(1);
      existingClient = row ?? null;
    }

    // If not found by email, try phone
    if (!existingClient && phone) {
      const [row] = await db.select().from(clients).where(eq(clients.phone, phone)).limit(1);
      existingClient = row ?? null;
    }

    // Step 2: If client exists, optionally update contact info if more complete
    if (existingClient) {
      // Check if we should update any fields (e.g., adding missing contact methods)
      const updates: Partial<typeof clients.$inferInsert> = {};
      let needsUpdate = false;

      if (email && !existingClient.email) {
        updates.email = email;
        needsUpdate = true;
      }
      if (phone && !existingClient.phone) {
        updates.phone = phone;
        needsUpdate = true;
      }
      if (whatsapp && !existingClient.whatsapp) {
        updates.whatsapp = whatsapp;
        needsUpdate = true;
      }
      if (instagramHandle && !existingClient.instagram_handle) {
        updates.instagram_handle = instagramHandle; // snake_case for DB
        needsUpdate = true;
      }

      // Update preferred contact if not set
      if (!existingClient.preferred_contact && channel) {
        const inferred = inferPreferredContact(channel, contactInfo);
        if (inferred) {
          updates.preferred_contact = inferred; // snake_case for DB
          needsUpdate = true;
        }
      }

      if (needsUpdate) {
        try {
          const [updatedClient] = await db.update(clients)
            .set(updates)
            .where(eq(clients.id, existingClient.id))
            .returning();
          return { client: updatedClient ?? existingClient, isNew: false };
        } catch (updateError) {
          console.error('Error updating client:', updateError);
          // Return existing client even if update fails
          return { client: existingClient, isNew: false };
        }
      }

      return { client: existingClient, isNew: false };
    }

    // Step 3: Create new client
    const preferredContact = inferPreferredContact(channel || null, contactInfo);

    const newClientData: typeof clients.$inferInsert = {
      name,
      email: email || null,
      phone: phone || null,
      whatsapp: whatsapp || phone || null, // Default whatsapp to phone if not provided
      instagram_handle: instagramHandle || null,
      preferred_contact: preferredContact || null,
      notes: notes || null,
      total_orders: 0,
      total_spent: 0,
      first_order_date: null,
      last_order_date: null,
    };

    const [newClient] = await db.insert(clients).values(newClientData).returning();
    return { client: newClient, isNew: true };
  } catch (error) {
    console.error('Error in findOrCreateClient:', error);
    throw error;
  }
}

/**
 * Update client statistics (total orders, total spent, first/last order dates)
 * Call this after creating or updating an order
 */
export async function updateClientStats(clientId: string): Promise<void> {
  try {
    // Calculate stats from orders
    const stats = await db
      .select({ total_amount: orders.total_amount, created_at: orders.created_at, delivery_date: orders.delivery_date })
      .from(orders)
      .where(eq(orders.client_id, clientId));

    if (stats.length === 0) {
      // No orders for this client, reset stats
      await db.update(clients)
        .set({ total_orders: 0, total_spent: 0, first_order_date: null, last_order_date: null })
        .where(eq(clients.id, clientId));
      return;
    }

    // Calculate aggregates
    const totalOrders = stats.length;
    const totalSpent = stats.reduce((sum, order) => sum + (order.total_amount || 0), 0);

    // Find first and last order dates
    const sortedDates = stats
      .map((order) => order.created_at)
      .filter((date): date is string => !!date)
      .sort();

    // Use UTC date for consistency with timestamp fields (created_at is stored in UTC)
    const firstOrderDate = sortedDates[0] ? new Date(sortedDates[0]).toISOString().split('T')[0] : null;
    const lastOrderDate = sortedDates[sortedDates.length - 1]
      ? new Date(sortedDates[sortedDates.length - 1]).toISOString().split('T')[0]
      : null;

    // Update client
    await db.update(clients)
      .set({
        total_orders: totalOrders,
        total_spent: Math.round(totalSpent * 100) / 100,
        first_order_date: firstOrderDate,
        last_order_date: lastOrderDate,
      })
      .where(eq(clients.id, clientId));
  } catch (error) {
    console.error('Error updating client stats:', error);
    throw error;
  }
}

/**
 * Search clients by name, email, or phone
 * Returns results sorted by relevance and total orders
 */
export async function searchClients(
  query: string,
  limit: number = 10
): Promise<ClientSearchResult[]> {
  try {
    const columns = {
      id: clients.id,
      name: clients.name,
      email: clients.email,
      phone: clients.phone,
      instagram_handle: clients.instagram_handle,
      preferred_contact: clients.preferred_contact,
      total_orders: clients.total_orders,
      total_spent: clients.total_spent,
      last_order_date: clients.last_order_date,
    };
    const toResult = (client: { [K in keyof typeof columns]: (typeof columns)[K]['_']['data'] | null }): ClientSearchResult => ({
      id: client.id!,
      name: client.name!,
      email: client.email,
      phone: client.phone,
      instagramHandle: client.instagram_handle,
      preferredContact: client.preferred_contact,
      totalOrders: client.total_orders || 0,
      totalSpent: String(client.total_spent ?? 0),
      lastOrderDate: client.last_order_date,
    });

    if (!query || query.trim().length < 2) {
      // For very short queries, return recent clients
      const data = await db.select(columns).from(clients)
        .orderBy(sql`${clients.last_order_date} desc nulls last`)
        .limit(limit);
      return data.map(toResult);
    }

    const searchTerm = query.trim().toLowerCase();
    const pattern = `%${searchTerm.replace(/[\\%_]/g, (c) => '\\' + c)}%`;

    // Search across name, email, and phone
    const data = await db.select(columns).from(clients)
      .where(or(ilike(clients.name, pattern), ilike(clients.email, pattern), ilike(clients.phone, pattern)))
      .orderBy(sql`${clients.total_orders} desc nulls first`)
      .limit(limit);

    return data.map(toResult);
  } catch (error) {
    console.error('Error searching clients:', error);
    throw error;
  }
}

/**
 * Get a single client by ID with full details
 */
export async function getClientById(clientId: string): Promise<Client | null> {
  try {
    const [row] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
    return row ?? null;
  } catch (error) {
    console.error('Error fetching client:', error);
    throw error;
  }
}

/**
 * Delete a client (soft delete - only if no orders)
 */
export async function deleteClient(clientId: string): Promise<{ success: boolean; error?: string }> {
  try {
    // Check if client has orders
    const existing = await db.select({ id: orders.id }).from(orders).where(eq(orders.client_id, clientId)).limit(1);
    if (existing.length > 0) {
      return { success: false, error: 'Cannot delete client with existing orders' };
    }

    await db.delete(clients).where(eq(clients.id, clientId));
    return { success: true };
  } catch (error) {
    console.error('Error deleting client:', error);
    return { success: false, error: 'Internal error deleting client' };
  }
}
