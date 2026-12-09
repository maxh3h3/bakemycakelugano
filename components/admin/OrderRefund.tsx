'use client';

/**
 * Refunds on an order. Lives at the very bottom of the EXPANDED order card,
 * on purpose: refunding should take a deliberate scroll, never a quick tap.
 * Shows refunds already made (everyone) and a quiet link to make one (owner).
 */

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Undo2 } from 'lucide-react';
import ConfirmationDialog from '@/components/ui/ConfirmationDialog';

interface RefundRow {
  id: string;
  date: string;
  amount: number;
  stripe_refund_id: string | null;
}

interface RefundState {
  viaStripe: boolean;
  total: number;
  refunded: number;
  refundable: number;
  refunds: RefundRow[];
  canRefund: boolean;
}

const chf = (n: number) =>
  new Intl.NumberFormat('de-CH', { style: 'currency', currency: 'CHF' }).format(n);

export default function OrderRefund({ orderId, onRefunded }: { orderId: string; onRefunded: () => void }) {
  const [state, setState] = useState<RefundState | null>(null);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/orders/${orderId}/refund`)
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (!cancelled && s) setState(s);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  if (!state) return null;
  const hasRefunds = state.refunds.length > 0;
  const canMake = state.canRefund && state.refundable > 0;
  if (!hasRefunds && !canMake) return null;

  const parsed = Number(amount.replace(',', '.'));
  const amountValid = Number.isFinite(parsed) && parsed > 0 && parsed <= state.refundable + 1e-9;

  const openPanel = () => {
    setAmount(state.refundable.toFixed(2));
    setReason('');
    setError(null);
    setOpen(true);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parsed, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Не удалось сделать возврат');
      setState(data);
      setOpen(false);
      onRefunded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сделать возврат');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <div className="mt-8 pt-4 border-t border-cream-200">
      {hasRefunds && (
        <div className="mb-3 text-xs sm:text-sm">
          <p className="font-medium text-red-700">
            ↩️ Возвращено {chf(state.refunded)} из {chf(state.total)}
          </p>
          <ul className="mt-1 space-y-0.5 text-charcoal-500">
            {state.refunds.map((r) => (
              <li key={r.id}>
                {format(new Date(r.date), 'dd.MM.yyyy')} · {chf(r.amount)} ·{' '}
                {r.stripe_refund_id ? 'через Stripe' : 'вручную'}
              </li>
            ))}
          </ul>
        </div>
      )}

      {canMake && !open && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={openPanel}
            className="inline-flex items-center gap-1.5 text-xs text-charcoal-500 hover:text-red-700 underline-offset-2 hover:underline"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Сделать возврат
          </button>
        </div>
      )}

      {canMake && open && (
        <div className="bg-white rounded-xl border-2 border-red-200 p-3 sm:p-4 space-y-3">
          <p className="font-heading font-semibold text-sm sm:text-base text-red-700">Возврат денег</p>
          <p className="text-xs sm:text-sm text-charcoal-700">
            {state.viaStripe
              ? 'Деньги вернутся на карту клиента через Stripe (обычно 5–10 дней). Комиссия Stripe не возвращается.'
              : 'Заказ оплачен не через Stripe (наличные, TWINT или перевод). Верните деньги сами — здесь только запись в бухгалтерии.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-[10rem_1fr] gap-3">
            <label className="text-xs text-charcoal-500">
              Сумма, CHF
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm text-charcoal-900 focus:outline-none focus:border-red-300"
              />
              <span className="mt-1 block">макс. {chf(state.refundable)}</span>
            </label>
            <label className="text-xs text-charcoal-500">
              Причина (для бухгалтерии)
              <input
                type="text"
                value={reason}
                maxLength={200}
                onChange={(e) => setReason(e.target.value)}
                placeholder="напр. торт не подошёл"
                className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm text-charcoal-900 focus:outline-none focus:border-red-300"
              />
            </label>
          </div>

          {error && <p className="text-xs sm:text-sm text-red-700">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={busy}
              className="px-3 py-2 text-xs sm:text-sm rounded-lg text-charcoal-700 hover:bg-cream-100"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={!amountValid || busy}
              className="px-3 py-2 text-xs sm:text-sm rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Вернуть {amountValid ? chf(parsed) : ''}
            </button>
          </div>
        </div>
      )}

      <ConfirmationDialog
        isOpen={confirming}
        onClose={() => !busy && setConfirming(false)}
        onConfirm={submit}
        title="Вернуть деньги?"
        message={
          state.viaStripe
            ? `${amountValid ? chf(parsed) : ''} будут возвращены клиенту через Stripe. Это нельзя отменить.`
            : `Возврат ${amountValid ? chf(parsed) : ''} будет записан в бухгалтерию. Деньги клиенту вы возвращаете сами.`
        }
        confirmText="Вернуть"
        cancelText="Отмена"
        variant="danger"
        isLoading={busy}
      />
    </div>
  );
}
