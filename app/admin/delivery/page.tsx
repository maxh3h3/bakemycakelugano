import { redirect } from 'next/navigation';
import { validateSession, getUserRole } from '@/lib/auth/session';
import { and, asc, gte, lte } from 'drizzle-orm';
import { orders as ordersTable } from '@/lib/db';
import { loadOrdersWithItems, type OrderWithItems } from '@/lib/orders/queries';
import AdminHeader from '@/components/admin/AdminHeader';
import DeliveryPageTabs from '@/components/admin/DeliveryPageTabs';
export type { OrderWithItems };

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function AdminDeliveryPage() {
  const isAuthenticated = await validateSession();
  if (!isAuthenticated) {
    redirect('/admin/login');
  }

  const role = await getUserRole();
  if (role !== 'cook' && role !== 'owner' && role !== 'delivery') {
    redirect('/admin/login');
  }

  // Fetch orders for the next 2 weeks (plus yesterday for late stragglers)
  const now = new Date();
  const from = new Date(now);
  from.setDate(from.getDate() - 1);

  const to = new Date(now);
  to.setDate(to.getDate() + 14);

  const fromStr = from.toISOString().split('T')[0];
  const toStr = to.toISOString().split('T')[0];

  let data: OrderWithItems[] | null = null;
  let error: Error | null = null;
  try {
    data = await loadOrdersWithItems({ where: and(gte(ordersTable.delivery_date, fromStr), lte(ordersTable.delivery_date, toStr)), orderBy: [asc(ordersTable.delivery_date), asc(ordersTable.created_at)] });
  } catch (e) {
    error = e as Error;
  }

  if (error || !data) {
    console.error('Error fetching delivery orders:', error);
    return (
      <div className="min-h-screen bg-cream-50">
        <AdminHeader role={role} />
        <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-5xl mx-auto">
            <div className="bg-white rounded-2xl shadow-md border-2 border-rose-300 p-12 text-center">
              <p className="text-rose-500 font-semibold">Ошибка загрузки заказов</p>
              {error && <p className="text-sm text-charcoal-500 mt-2">{error.message}</p>}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Exclude immediate (walk-in shelf) sales — they have no delivery/pickup
  const orders = data.filter(
    (o) => o.delivery_type !== 'immediate'
  );

  return (
    <div className="min-h-screen bg-cream-50">
      <AdminHeader role={role} />
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-5xl mx-auto">
          <div className="mb-6 md:mb-8">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold text-brown-500 mb-1">
              Доставки и самовывоз
            </h1>
            <p className="text-sm text-charcoal-500">
              Статус оплаты и информация о доставке / самовывозе
            </p>
          </div>

          <DeliveryPageTabs orders={orders} />
        </div>
      </main>
    </div>
  );
}
