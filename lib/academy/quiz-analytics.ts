// Browser side of the quiz funnel: a random visit id kept on the device and one small beacon per
// step. No cookie and nothing personal; the email only ever travels with the quiz result.
const VISIT_KEY = 'bmc.academyVisit';

let memoryId: string | null = null;

export function visitId(): string {
  try {
    const saved = localStorage.getItem(VISIT_KEY);
    if (saved) return saved;
    const id = crypto.randomUUID();
    localStorage.setItem(VISIT_KEY, id);
    return id;
  } catch {
    // Private mode without storage: one id for this page load.
    memoryId ??= crypto.randomUUID();
    return memoryId;
  }
}

export type FunnelEvent = 'landing' | 'start' | 'question' | 'email_view' | 'submit';

export function sendEvent(
  event: FunnelEvent,
  tracking: Record<string, string>,
  extra: { step?: number; question_id?: string; ms?: number } = {},
) {
  try {
    const body = JSON.stringify({
      event,
      visit_id: visitId(),
      source: tracking.utm_source || tracking.source || '',
      campaign: tracking.utm_campaign || '',
      ...extra,
    });
    // sendBeacon survives the tab closing, which is exactly when people drop off.
    if (navigator.sendBeacon?.('/api/academy/quiz/event', body)) return;
    fetch('/api/academy/quiz/event', { method: 'POST', body, keepalive: true }).catch(() => {});
  } catch { /* analytics never breaks the quiz */ }
}
