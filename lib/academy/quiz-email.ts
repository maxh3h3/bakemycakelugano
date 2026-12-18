// The Academy quiz report as an email: table layout and inline styles, so it reads well in
// Gmail, Apple Mail and Outlook, on phones too. Pure function of the report.
import { EMAIL_SUBJECT, REPORT_UI } from './quiz-content';
import type { QuizReport } from './quiz-engine';

const SITE = 'https://bakemycakelugano.ch';
const C = { ivory: '#FAF7F2', paper: '#FFFDF9', blush: '#E8D2CC', blushSoft: '#F3E6E1', rose: '#B88B82', roseDeep: '#9A6E65', cocoa: '#49362F', cocoaSoft: '#7A665E', line: '#E9DED8' };
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const label = (t: string) => `<p style="margin:0 0 6px;font:600 11px/1.4 ${SANS};letter-spacing:2px;text-transform:uppercase;color:${C.cocoaSoft}">${esc(t)}</p>`;
const h2 = (t: string) => `<h2 style="margin:0 0 14px;font:400 26px/1.2 ${SERIF};color:${C.cocoa}">${esc(t)}</h2>`;
const p = (t: string, style = '') => `<p style="margin:0 0 10px;font:400 15px/1.6 ${SANS};color:${C.cocoa};${style}">${esc(t)}</p>`;
const card = (inner: string, bg = C.paper, extra = '') => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${bg};border:1px solid ${C.line};border-radius:16px;margin:0 0 12px;${extra}"><tr><td style="padding:18px 20px">${inner}</td></tr></table>`;
const section = (inner: string) => `<tr><td class="pad" style="padding:18px 28px">${inner}</td></tr>`;

export function renderQuizEmail(r: QuizReport) {
  const levelCells = r.level.of.map((l, i) => `<td width="25%" valign="top" style="padding:0 3px">
      <div style="height:6px;border-radius:6px;background:${i <= r.level.index ? C.rose : C.blushSoft};font-size:0;line-height:0">&nbsp;</div>
      <p style="margin:6px 0 0;font:${i === r.level.index ? 600 : 400} 12px/1.3 ${SANS};color:${i === r.level.index ? C.cocoa : C.cocoaSoft}">${esc(l)}</p></td>`).join('');

  const areaRows = r.areas.map((a) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${C.line};font:400 15px/1.4 ${SANS};color:${C.cocoa}">${esc(a.label)}</td>
    <td align="right" style="padding:10px 0;border-bottom:1px solid ${C.line};font:400 18px/1.4 ${SERIF};color:${a.right === a.of ? C.cocoa : C.roseDeep}">${esc(a.value)}</td></tr>`).join('');

  const review = r.review.map((q, i) => card(`<p style="margin:0 0 10px;font:400 17px/1.4 ${SERIF};color:${C.cocoa}">${i + 1}. ${esc(q.title)}</p>
        ${q.ok ? '' : p(`${REPORT_UI.yourAnswer}: ${q.yours}`, `color:${C.roseDeep};margin-bottom:4px;`)}
        ${p(`${q.ok ? '✓ ' : ''}${REPORT_UI.rightAnswer}: ${q.right}`, 'font-weight:600;')}
        ${p(q.explain, `margin:0;color:${C.cocoaSoft};font-size:14px;`)}`)).join('');

  const html = `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(EMAIL_SUBJECT)}</title>
<style>@media (max-width:620px){.wrap{width:100%!important}.pad{padding-left:16px!important;padding-right:16px!important}}</style></head>
<body style="margin:0;padding:0;background:${C.ivory}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(`${r.score.correct} su ${r.score.total}: ${r.level.label}. Le risposte con la spiegazione, e in allegato la nostra ricetta.`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.ivory}"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px">
  <tr><td align="center" style="padding:6px 0 18px;font:600 12px/1 ${SANS};letter-spacing:4px;text-transform:uppercase;color:${C.cocoa}">Bake My Cake Academy &middot; Lugano</td></tr>
  <tr><td class="pad" style="padding:0 28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper};border:1px solid ${C.line};border-radius:22px;overflow:hidden">
      <tr><td style="background:${C.blush};padding:26px 24px 22px;text-align:center">
        ${label(REPORT_UI.scoreEyebrow)}
        <p style="margin:0;font:400 48px/1.1 ${SERIF};color:${C.cocoa}">${esc(REPORT_UI.scoreOf(r.score.correct, r.score.total))}</p>
        <p style="margin:8px 0 0;font:400 22px/1.2 ${SERIF};color:${C.cocoa}">${esc(r.level.label)}</p>
      </td></tr>
      <tr><td style="padding:22px 24px 22px">${label(REPORT_UI.level)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${levelCells}</tr></table>
        <p style="margin:16px 0 0">${label(REPORT_UI.goal)}</p><p style="margin:0;font:400 19px/1.3 ${SERIF};color:${C.cocoa}">${esc(r.goal)}</p></td></tr>
    </table>
  </td></tr>
  ${section(card(`<h3 style="margin:0 0 8px;font:400 22px/1.2 ${SERIF};color:${C.cocoa}">📎 ${esc(REPORT_UI.recipeTitle)}</h3>${p(REPORT_UI.recipe, 'margin:0;')}`, C.blushSoft))}
  ${section(`${h2(REPORT_UI.areas)}${card(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${areaRows}</table>`)}`)}
  ${section(`${h2(REPORT_UI.review)}${review}`)}
  ${section(card(`<h3 style="margin:0 0 8px;font:400 22px/1.2 ${SERIF};color:${C.cocoa}">${esc(REPORT_UI.academyTitle)}</h3>${p(REPORT_UI.academy, 'margin:0;')}`, C.blushSoft))}
  <tr><td align="center" class="pad" style="padding:10px 28px 24px">
    ${p(REPORT_UI.notice, `font-size:13px;font-style:italic;color:${C.cocoaSoft};text-align:center;`)}
    <p style="margin:14px 0 8px;font:italic 400 22px/1.3 ${SERIF};color:${C.cocoa}">${esc(REPORT_UI.closing[0])}</p>
    <p style="margin:0;font:400 15px/1.6 ${SANS};color:${C.cocoaSoft}">${esc(REPORT_UI.closing[1])}<br>${esc(REPORT_UI.closing[2])}</p>
  </td></tr>
  <tr><td class="pad" style="padding:16px 28px 8px;border-top:1px solid ${C.line}">
    <p style="margin:0 0 6px;font:400 12px/1.6 ${SANS};color:${C.cocoaSoft};text-align:center">Hai ricevuto questa email perché hai fatto il test della Bake My Cake Academy su <a href="${SITE}" style="color:${C.roseDeep}">bakemycakelugano.ch</a>.</p>
    <p style="margin:0 0 6px;font:400 12px/1.6 ${SANS};color:${C.cocoaSoft};text-align:center">Per non ricevere più comunicazioni o cancellare i tuoi dati, rispondi a questa email o scrivi a <a href="mailto:info@bakemycakelugano.ch" style="color:${C.roseDeep}">info@bakemycakelugano.ch</a>.</p>
    <p style="margin:0;font:400 12px/1.6 ${SANS};color:${C.cocoaSoft};text-align:center">Bake My Cake Sagl &middot; Via Selva 4, 6900 Massagno (Svizzera)</p>
  </td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    'BAKE MY CAKE ACADEMY · LUGANO', '',
    `${REPORT_UI.scoreEyebrow}: ${r.score.correct} su ${r.score.total} · ${r.level.label}`,
    `${REPORT_UI.goal}: ${r.goal}`, '',
    REPORT_UI.recipeTitle.toUpperCase(), REPORT_UI.recipe, '',
    REPORT_UI.areas.toUpperCase(), ...r.areas.map((a) => `- ${a.label}: ${a.value}`), '',
    REPORT_UI.review.toUpperCase(),
    ...r.review.flatMap((q, i) => [`${i + 1}. ${q.title}`, ...(q.ok ? [] : [`  ${REPORT_UI.yourAnswer}: ${q.yours}`]), `  ${REPORT_UI.rightAnswer}: ${q.right}`, `  ${q.explain}`, '']),
    REPORT_UI.academy, '', REPORT_UI.closing.join('\n'), '',
    'Per non ricevere più comunicazioni o cancellare i tuoi dati, rispondi a questa email o scrivi a info@bakemycakelugano.ch.',
    'Bake My Cake Sagl · Via Selva 4, 6900 Massagno (Svizzera)',
  ].join('\n');

  return { subject: EMAIL_SUBJECT, html, text };
}
