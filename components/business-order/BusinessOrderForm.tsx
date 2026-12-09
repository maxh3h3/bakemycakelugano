'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Minus, Plus, Check } from 'lucide-react';
import type { PriceListItem } from '@/lib/clients/price-list';
import type { HistoryOrder } from '@/lib/business-orders/portal';
import { isWeekend } from '@/lib/business-orders/dates';
import { DayPicker } from 'react-day-picker';
import { enGB, it } from 'date-fns/locale';
import 'react-day-picker/style.css';

// The business's private order page. Positions + prices come from its price
// list; the server re-prices everything. Delivery only, free, unpaid
// (invoiced later), and it cannot be cancelled from here.

type Lang = 'it' | 'en';

const T = {
  it: {
    ordersFor: 'Ordini per',
    newOrder: 'Nuovo ordine',
    deliveryDate: 'Data di consegna',
    cutoff: 'Consegne dal lunedì al venerdì. Ordini entro le 16:00 per il giorno dopo; dopo le 16:00, dal giorno successivo.',
    notes: 'Note (facoltative)',
    notesPlaceholder: 'Orario, richieste particolari…',
    total: 'Totale',
    terms: 'Consegna gratuita · nessun pagamento ora, riceverete la fattura.',
    send: 'Invia ordine',
    confirmTitle: 'Confermi l’ordine?',
    confirmText: 'Una volta inviato, l’ordine va in produzione e non si può annullare da qui.',
    confirm: 'Sì, invia',
    back: 'Indietro',
    sending: 'Invio…',
    sent: (n: string) => `Ordine #${n} ricevuto. Grazie!`,
    another: 'Nuovo ordine',
    history: 'I vostri ordini',
    noHistory: 'Nessun ordine finora.',
    planned: 'In programma',
    delivered: 'Consegnato',
    noPositions: 'Nessun prodotto disponibile al momento. Contattateci.',
    errors: {
      empty_order: 'Scegliete almeno un prodotto.',
      invalid_date: 'Questa data non è più disponibile. Sceglietene un’altra.',
      weekend: 'Niente consegne il sabato e la domenica. Scegliete un giorno feriale.',
      unknown_position: 'Il listino è cambiato. Ricaricate la pagina.',
      invalid_quantity: 'Quantità non valida.',
      not_found: 'Questo link non è più valido. Contattateci.',
      generic: 'Ordine non inviato. Riprovate o contattateci.',
    } as Record<string, string>,
  },
  en: {
    ordersFor: 'Orders for',
    newOrder: 'New order',
    deliveryDate: 'Delivery date',
    cutoff: 'Deliveries Monday to Friday. Order by 4 pm for next-day delivery; after 4 pm, the day after.',
    notes: 'Notes (optional)',
    notesPlaceholder: 'Time, special requests…',
    total: 'Total',
    terms: 'Free delivery · nothing to pay now, you will receive an invoice.',
    send: 'Send order',
    confirmTitle: 'Confirm the order?',
    confirmText: 'Once sent, the order goes into production and cannot be cancelled here.',
    confirm: 'Yes, send',
    back: 'Back',
    sending: 'Sending…',
    sent: (n: string) => `Order #${n} received. Thank you!`,
    another: 'New order',
    history: 'Your orders',
    noHistory: 'No orders yet.',
    planned: 'Scheduled',
    delivered: 'Delivered',
    noPositions: 'No products available right now. Please contact us.',
    errors: {
      empty_order: 'Choose at least one product.',
      invalid_date: 'This date is no longer available. Please pick another.',
      weekend: 'No deliveries on Saturday or Sunday. Please pick a weekday.',
      unknown_position: 'The price list has changed. Please reload the page.',
      invalid_quantity: 'Invalid quantity.',
      not_found: 'This link is no longer valid. Please contact us.',
      generic: 'Order not sent. Try again or contact us.',
    } as Record<string, string>,
  },
};

const chf = (n: number) => `CHF ${n.toFixed(2)}`;

// The calendar works with local Date objects; the order with YYYY-MM-DD.
const toDate = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const toYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function formatDate(date: string | null, lang: Lang) {
  if (!date) return '';
  return new Date(`${date}T12:00:00`).toLocaleDateString(lang === 'it' ? 'it-CH' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const fieldClass =
  'px-3 py-2.5 border-2 border-cream-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brown-500 focus:border-transparent';
const inputClass = `w-full ${fieldClass}`;

export default function BusinessOrderForm({
  token,
  businessName,
  priceList,
  dates,
  today,
  history,
}: {
  token: string;
  businessName: string;
  priceList: PriceListItem[];
  dates: { earliest: string; latest: string };
  today: string;
  history: HistoryOrder[];
}) {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>('it');
  const t = T[lang];

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [deliveryDate, setDeliveryDate] = useState(dates.earliest);
  const [notes, setNotes] = useState('');
  const [step, setStep] = useState<'form' | 'confirm' | 'sending' | 'sent'>('form');
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [orderNumber, setOrderNumber] = useState('');
  const [error, setError] = useState('');

  const total = useMemo(
    () => priceList.reduce((s, p) => s + (quantities[p.name] ?? 0) * p.price, 0),
    [priceList, quantities]
  );
  const hasItems = Object.values(quantities).some((q) => q > 0);

  const setQty = (name: string, q: number) =>
    setQuantities((prev) => ({ ...prev, [name]: Math.max(0, Math.min(500, Math.floor(q) || 0)) }));

  const review = () => {
    setError('');
    if (!hasItems) return setError(t.errors.empty_order);
    if (!deliveryDate || deliveryDate < dates.earliest || deliveryDate > dates.latest) {
      return setError(t.errors.invalid_date);
    }
    if (isWeekend(deliveryDate)) return setError(t.errors.weekend);
    setStep('confirm');
  };

  const send = async () => {
    setStep('sending');
    setError('');
    try {
      const r = await fetch(`/api/b/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId,
          locale: lang,
          deliveryDate,
          notes,
          items: Object.entries(quantities)
            .filter(([, q]) => q > 0)
            .map(([name, quantity]) => ({ name, quantity })),
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) {
        setError(t.errors[d.error] ?? t.errors.generic);
        setStep('form');
        return;
      }
      setOrderNumber(d.orderNumber);
      setStep('sent');
      router.refresh(); // pull the new order into the history below
    } catch {
      setError(t.errors.generic);
      setStep('form'); // same requestId: a retry cannot create a second order
    }
  };

  const startAnother = () => {
    setQuantities({});
    setNotes('');
    setRequestId(crypto.randomUUID());
    setStep('form');
  };

  return (
    <main className="max-w-xl mx-auto px-4 py-6 sm:py-10">
      <style>{`
        .bmk-cal .rdp-root { --rdp-accent-color: #8B6B47; --rdp-accent-background-color: #F9F6F1; --rdp-day-height: 42px; --rdp-day_button-height: 40px; --rdp-day_button-border-radius: 10px; --rdp-disabled-opacity: 0.25; --rdp-nav-height: 40px; }
        .bmk-cal .rdp-months, .bmk-cal .rdp-month, .bmk-cal .rdp-month_grid { width: 100%; max-width: none; }
        .bmk-cal .rdp-month_grid { table-layout: fixed; }
        .bmk-cal .rdp-day, .bmk-cal .rdp-day_button { width: 100%; }
        .bmk-cal .rdp-month_caption { padding-left: 8px; font-weight: 600; text-transform: capitalize; }
        .bmk-cal .rdp-weekday { color: #8B6B47; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; }
        .bmk-cal .rdp-selected .rdp-day_button { background: #8B6B47; color: #fff; border-color: #8B6B47; font-weight: 700; }
        .bmk-cal .rdp-today:not(.rdp-selected) .rdp-day_button { color: inherit; font-weight: 700; }
      `}</style>
      <header className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Image src="/images/icons/bmk_logo.png" alt="Bake My Cake" width={48} height={48} className="rounded-full" />
          <div>
            <p className="text-xs uppercase tracking-wider text-charcoal-500">{t.ordersFor}</p>
            <h1 className="font-heading text-2xl font-bold text-charcoal-900 leading-tight">{businessName}</h1>
          </div>
        </div>
        <div className="flex text-sm border-2 border-cream-300 rounded-lg overflow-hidden shrink-0">
          {(['it', 'en'] as Lang[]).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`px-3 py-1.5 font-semibold uppercase ${lang === l ? 'bg-brown-500 text-white' : 'text-charcoal-700 bg-white'}`}
            >
              {l}
            </button>
          ))}
        </div>
      </header>

      <section className="bg-white border-2 border-cream-200 rounded-2xl p-5 sm:p-6 mb-8">
        {step === 'sent' ? (
          <div className="text-center py-6">
            <div className="w-12 h-12 rounded-full bg-brown-500 text-white flex items-center justify-center mx-auto mb-4">
              <Check className="w-6 h-6" />
            </div>
            <p className="font-heading text-xl font-bold mb-6">{t.sent(orderNumber)}</p>
            <button
              onClick={startAnother}
              className="px-5 py-2.5 border-2 border-brown-500 text-brown-600 rounded-lg font-semibold hover:bg-cream-100"
            >
              {t.another}
            </button>
          </div>
        ) : priceList.length === 0 ? (
          <p className="text-charcoal-700">{t.noPositions}</p>
        ) : (
          <>
            <h2 className="font-heading text-xl font-bold mb-4">{t.newOrder}</h2>

            <ul className="divide-y divide-cream-200 mb-6">
              {priceList.map((p) => {
                const q = quantities[p.name] ?? 0;
                return (
                  <li key={p.name} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-charcoal-900">{p.name}</p>
                      <p className="text-sm text-charcoal-500">{chf(p.price)}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setQty(p.name, q - 1)}
                        disabled={q === 0 || step !== 'form'}
                        aria-label="−"
                        className="w-10 h-10 rounded-lg border-2 border-cream-300 flex items-center justify-center disabled:opacity-30"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={500}
                        value={q === 0 ? '' : q}
                        placeholder="0"
                        disabled={step !== 'form'}
                        onChange={(e) => setQty(p.name, Number(e.target.value))}
                        className="w-14 h-10 text-center text-lg font-semibold border-2 border-cream-300 rounded-lg [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => setQty(p.name, q + 1)}
                        disabled={step !== 'form'}
                        aria-label="+"
                        className="w-10 h-10 rounded-lg bg-brown-500 text-white flex items-center justify-center disabled:opacity-30"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <fieldset disabled={step !== 'form'} className="space-y-5 min-w-0">
              <div>
                <label className="block text-sm font-semibold text-charcoal-700 mb-1">{t.deliveryDate}</label>
                <div className="bmk-cal border-2 border-cream-300 rounded-xl p-2">
                  <DayPicker
                    mode="single"
                    required
                    locale={lang === 'it' ? it : enGB}
                    weekStartsOn={1}
                    selected={toDate(deliveryDate)}
                    defaultMonth={toDate(deliveryDate)}
                    startMonth={toDate(dates.earliest)}
                    endMonth={toDate(dates.latest)}
                    disabled={[
                      { before: toDate(dates.earliest) },
                      { after: toDate(dates.latest) },
                      { dayOfWeek: [0, 6] },
                    ]}
                    onSelect={(d) => {
                      if (d) {
                        setDeliveryDate(toYmd(d));
                        setError('');
                      }
                    }}
                  />
                </div>
                <p className="text-xs text-charcoal-500 mt-1">{t.cutoff}</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-charcoal-700 mb-1">{t.notes}</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.notesPlaceholder}
                  maxLength={1000}
                  rows={2}
                  className={inputClass}
                />
              </div>
            </fieldset>

            <div className="border-t-2 border-cream-200 mt-6 pt-4">
              <div className="flex items-baseline justify-between mb-1">
                <span className="font-semibold text-charcoal-700">{t.total}</span>
                <span className="font-heading text-2xl font-bold text-brown-600">{chf(total)}</span>
              </div>
              <p className="text-xs text-charcoal-500 mb-4">{t.terms}</p>

              {error && (
                <div className="bg-red-50 border-2 border-red-200 rounded-lg p-3 text-sm text-red-700 mb-3">{error}</div>
              )}

              {step === 'form' ? (
                <button
                  onClick={review}
                  className="w-full py-3 bg-brown-500 text-white rounded-lg font-semibold text-lg hover:bg-brown-600 transition-colors"
                >
                  {t.send}
                </button>
              ) : (
                <div className="bg-cream-100 border-2 border-cream-300 rounded-lg p-4">
                  <p className="font-semibold mb-1">{t.confirmTitle}</p>
                  <p className="text-sm text-charcoal-700 mb-1">
                    {formatDate(deliveryDate, lang)} · {chf(total)}
                  </p>
                  <p className="text-sm text-charcoal-700 mb-4">{t.confirmText}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={send}
                      disabled={step === 'sending'}
                      className="flex-1 py-2.5 bg-brown-500 text-white rounded-lg font-semibold hover:bg-brown-600 disabled:opacity-60"
                    >
                      {step === 'sending' ? t.sending : t.confirm}
                    </button>
                    <button
                      onClick={() => setStep('form')}
                      disabled={step === 'sending'}
                      className="px-4 py-2.5 bg-white border-2 border-cream-300 rounded-lg text-charcoal-700"
                    >
                      {t.back}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      <section>
        <h2 className="font-heading text-xl font-bold mb-3">{t.history}</h2>
        {history.length === 0 ? (
          <p className="text-sm text-charcoal-500">{t.noHistory}</p>
        ) : (
          <ul className="space-y-3">
            {history.map((o, i) => {
              const upcoming = !!o.deliveryDate && o.deliveryDate >= today;
              return (
                <li key={`${o.orderNumber}-${i}`} className="bg-white border-2 border-cream-200 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <p className="font-semibold text-charcoal-900">{formatDate(o.deliveryDate, lang)}</p>
                      {o.orderNumber && <p className="text-xs text-charcoal-500">#{o.orderNumber}</p>}
                    </div>
                    <span
                      className={`text-xs font-semibold px-2 py-1 rounded-full shrink-0 ${
                        upcoming ? 'bg-brown-500 text-white' : 'bg-cream-200 text-charcoal-700'
                      }`}
                    >
                      {upcoming ? t.planned : t.delivered}
                    </span>
                  </div>
                  <ul className="text-sm text-charcoal-700 space-y-0.5">
                    {o.items.map((it, j) => (
                      <li key={j} className="flex justify-between gap-3">
                        <span>
                          {it.quantity}× {it.name}
                        </span>
                        <span className="text-charcoal-500 shrink-0">{chf(it.quantity * it.unitPrice)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-right font-semibold text-charcoal-900 mt-2">{chf(o.total)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
