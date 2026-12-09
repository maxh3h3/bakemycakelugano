import { notFound } from 'next/navigation';
import { findBusinessByToken, orderHistory } from '@/lib/business-orders/portal';
import { deliveryWindow, luganoToday } from '@/lib/business-orders/dates';
import BusinessOrderForm from '@/components/business-order/BusinessOrderForm';

export const dynamic = 'force-dynamic';

export default async function BusinessOrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const business = await findBusinessByToken(token);
  if (!business) notFound();

  const history = await orderHistory(business.id);

  return (
    <BusinessOrderForm
      token={token}
      businessName={business.name}
      priceList={business.priceList}
      dates={deliveryWindow()}
      today={luganoToday()}
      history={history}
    />
  );
}
