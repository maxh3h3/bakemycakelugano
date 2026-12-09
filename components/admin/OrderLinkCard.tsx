'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link2 } from 'lucide-react';

// The business's private order page: /b/<token>.
// Sent once on WhatsApp; the business orders from its price list, unpaid,
// straight into production. "Заменить" kills the old link.

export default function OrderLinkCard({ clientId, hasPriceList }: { clientId: string; hasPriceList: boolean }) {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/admin/clients/${clientId}/order-link`)
      .then((r) => r.json())
      .then((d) => setToken(d.token ?? null))
      .catch(() => setError('Не удалось загрузить ссылку'))
      .finally(() => setLoading(false));
  }, [clientId]);

  const link = token ? `${window.location.origin}/b/${token}` : '';

  const makeLink = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await fetch(`/api/admin/clients/${clientId}/order-link`, { method: 'POST' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Не удалось создать ссылку');
      setToken(d.token);
      setConfirmReplace(false);
      setCopied(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать ссылку');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white border-2 border-cream-200 rounded-xl p-6">
      <h3 className="text-lg font-heading font-bold text-charcoal-900 mb-1">Ссылка для заказов</h3>
      <p className="text-xs text-charcoal-500 mb-4 flex items-center gap-1">
        <Link2 className="w-3 h-3" />
        Клиент заказывает по прайсу сам: доставка, без оплаты, сразу в производство
      </p>

      {error && (
        <div className="bg-red-50 border-2 border-red-200 rounded-lg p-3 text-sm text-red-700 mb-3">{error}</div>
      )}

      {loading ? (
        <p className="text-sm text-charcoal-500">Загрузка...</p>
      ) : !hasPriceList ? (
        <p className="text-sm text-charcoal-500">Сначала добавьте позиции в прайс.</p>
      ) : !token ? (
        <button
          onClick={makeLink}
          disabled={busy}
          className="px-4 py-2 bg-brown-500 text-white rounded-lg hover:bg-brown-600 transition-colors text-sm font-semibold disabled:opacity-50"
        >
          {busy ? 'Создание...' : 'Создать ссылку'}
        </button>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
              className="flex-1 min-w-0 px-3 py-2 border-2 border-cream-300 rounded-lg text-sm text-charcoal-700 bg-cream-50"
            />
            <button
              onClick={copy}
              className="flex items-center gap-1 px-4 py-2 bg-brown-500 text-white rounded-lg hover:bg-brown-600 transition-colors text-sm font-semibold shrink-0"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Скопировано' : 'Копировать'}
            </button>
          </div>

          {confirmReplace ? (
            <div className="bg-cream-100 border-2 border-cream-300 rounded-lg p-3 text-sm text-charcoal-700">
              <p className="mb-3">Старая ссылка перестанет работать. Новую нужно будет отправить клиенту.</p>
              <div className="flex gap-2">
                <button
                  onClick={makeLink}
                  disabled={busy}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-semibold disabled:opacity-50"
                >
                  {busy ? 'Замена...' : 'Заменить'}
                </button>
                <button
                  onClick={() => setConfirmReplace(false)}
                  disabled={busy}
                  className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Отмена
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setConfirmReplace(true)}
              className="text-sm font-semibold text-brown-600 hover:text-brown-700"
            >
              Заменить ссылку
            </button>
          )}
        </div>
      )}
    </div>
  );
}
