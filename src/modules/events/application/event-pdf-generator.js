import { formatDate } from '../../../shared/utils/date.js';
import { formatMoney } from '../../../shared/utils/money.js';
import { calculateAppliedPayment, calculateOutstanding } from '../../settlements/domain/payment-progress.js';

const PARTICIPANT_LIMIT = 8;
const PURCHASE_LIMIT = 6;

function latinPdfText(value) {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/[^\u0009\u000a\u000d\u0020-\u00ff]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\r?\n/g, '\\n');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function textLine(x, y, size, text, fontName = 'F1') {
  const font = fontName === true ? 'F2' : fontName;
  return `BT /${font} ${size} Tf ${x} ${y} Td (${latinPdfText(text)}) Tj ET`;
}

function shortText(value, maxLength) {
  const text = String(value ?? '-');
  return text.length > maxLength ? `${text.slice(0, Math.max(0, maxLength - 3))}...` : text;
}

function estimatedTextWidth(text, size) {
  return String(text).length * size * 0.49;
}

function rightTextLine(x, y, size, text, fontName = 'F1') {
  return textLine(Math.max(42, x - estimatedTextWidth(text, size)), y, size, text, fontName);
}

function centerTextLine(y, size, text, fontName = 'F1') {
  return textLine((595 - estimatedTextWidth(text, size)) / 2, y, size, text, fontName);
}

function fillColor([red, green, blue]) {
  return `${red} ${green} ${blue} rg`;
}

function strokeColor([red, green, blue]) {
  return `${red} ${green} ${blue} RG`;
}

function filledRectangle(x, y, width, height, color) {
  return `q ${fillColor(color)} ${x} ${y} ${width} ${height} re f Q`;
}

function outlinedRectangle(x, y, width, height, color, lineWidth = 0.8) {
  return `q ${strokeColor(color)} ${lineWidth} w ${x} ${y} ${width} ${height} re S Q`;
}

function horizontalLine(x1, y, x2, color, lineWidth = 0.5) {
  return `q ${strokeColor(color)} ${lineWidth} w ${x1} ${y} m ${x2} ${y} l S Q`;
}

function filledTriangle(points, color) {
  const [[x1, y1], [x2, y2], [x3, y3]] = points;
  return `q ${fillColor(color)} ${x1} ${y1} m ${x2} ${y2} l ${x3} ${y3} l h f Q`;
}

export function buildEventReport(context) {
  const participantRows = context.settlement.slice(0, PARTICIPANT_LIMIT).map((row) => ({
    name: row.participant.name,
    due: row.due,
    paid: calculateAppliedPayment(row.due, row.simulatedPaid),
    itemCredit: row.itemCredit || 0,
    outstanding: calculateOutstanding(row.due, row.simulatedPaid, row.itemCredit)
  }));

  const purchases = context.purchases.slice(0, PURCHASE_LIMIT).map((purchase) => ({
    name: purchase.name,
    buyer: context.participants.find((participant) => participant.id === purchase.participant_id)?.name || '-',
    total: purchase.total_value
  }));

  return {
    event: {
      name: context.event.name,
      category: context.event.category || '-',
      date: formatDate(context.event.event_date),
      location: context.event.location || '-'
    },
    summary: [
      ['Despesas registradas', context.totalPurchased],
      ['Total devido com ajustes', context.totalConsumed],
      ['Pagamentos registrados', context.totalPaid],
      ['Abatimento por itens entregues', context.totalItemCredits],
      ['Em aberto', context.pending],
      ['Resultado atual', context.result.currentResult]
    ],
    adjustments: [
      ['Juros', Number(context.adjustments.interest_percent || 0)],
      ['Desperdício', Number(context.adjustments.waste_percent || 0)]
    ],
    participants: participantRows,
    participantTotal: context.settlement.length,
    purchases,
    purchaseTotal: context.purchases.length
  };
}

function buildContent(report) {
  const colors = {
    paper: [1, 0.98, 0.94],
    ink: [0.09, 0.07, 0.04],
    gold: [0.62, 0.4, 0.1],
    border: [0.78, 0.57, 0.15],
    rule: [0.82, 0.75, 0.62]
  };

  const lines = [
    filledRectangle(0, 0, 595, 842, colors.paper),
    filledTriangle([[278, 798], [290, 798], [318, 762]], colors.border),
    filledTriangle([[309, 798], [323, 798], [281, 750]], colors.border),
    fillColor(colors.gold),
    centerTextLine(735, 16, 'XIRU EVENTS', 'F3'),
    fillColor(colors.ink),
    centerTextLine(713, 9, 'COMPROVANTE DO EVENTO'),
    outlinedRectangle(40, 624, 515, 76, colors.border),
    fillColor(colors.ink),
    textLine(54, 680, 9, `Evento: ${shortText(report.event.name, 66)}`, 'F2'),
    textLine(54, 664, 9, `Categoria: ${shortText(report.event.category, 70)}`, 'F2'),
    textLine(54, 648, 9, `Data: ${report.event.date}`),
    textLine(54, 632, 9, `Local: ${shortText(report.event.location, 66)}`),
    fillColor(colors.gold),
    textLine(40, 594, 12, 'Resumo financeiro', 'F3')
  ];

  report.summary.forEach(([label, value], index) => {
    const y = 568 - index * 19;
    lines.push(
      fillColor(colors.ink),
      textLine(44, y, 9, label),
      rightTextLine(550, y, 9, formatMoney(value), 'F2'),
      horizontalLine(40, y - 10, 555, colors.rule)
    );
  });

  lines.push(
    fillColor(colors.gold),
    textLine(40, 442, 12, 'Ajustes aplicados', 'F3')
  );

  report.adjustments.forEach(([label, value], index) => {
    const y = 418 - index * 20;
    lines.push(
      fillColor(colors.ink),
      textLine(44, y, 9, label),
      rightTextLine(550, y, 9, `${value.toFixed(2)}%`, 'F2'),
      horizontalLine(40, y - 10, 555, colors.rule)
    );
  });

  lines.push(
    fillColor(colors.gold),
    textLine(40, 358, 12, `Participantes (${Math.min(report.participants.length, PARTICIPANT_LIMIT)} de ${report.participantTotal})`, 'F3'),
    fillColor(colors.ink),
    textLine(44, 340, 8, 'Nome'),
    textLine(265, 340, 8, 'Devido'),
    textLine(342, 340, 8, 'Pago'),
    textLine(415, 340, 8, 'Abatimento'),
    textLine(505, 340, 8, 'Aberto'),
    horizontalLine(40, 332, 555, colors.rule)
  );

  report.participants.forEach((row, index) => {
    const y = 315 - index * 15;
    lines.push(
      fillColor(colors.ink),
      textLine(48, y, 8, shortText(row.name, 34)),
      textLine(265, y, 8, formatMoney(row.due)),
      textLine(342, y, 8, formatMoney(row.paid)),
      textLine(415, y, 8, formatMoney(row.itemCredit)),
      textLine(505, y, 8, formatMoney(row.outstanding)),
      horizontalLine(40, y - 8, 555, colors.rule)
    );
  });

  lines.push(
    fillColor(colors.gold),
    textLine(40, 172, 12, `Compras (${Math.min(report.purchases.length, PURCHASE_LIMIT)} de ${report.purchaseTotal})`, 'F3')
  );
  report.purchases.forEach((purchase, index) => {
    const y = 151 - index * 15;
    lines.push(
      fillColor(colors.ink),
      textLine(48, y, 8, `${shortText(purchase.name, 43)} - ${shortText(purchase.buyer, 22)}`),
      rightTextLine(550, y, 8, formatMoney(purchase.total), 'F2'),
      horizontalLine(40, y - 8, 555, colors.rule)
    );
  });

  lines.push(fillColor(colors.gold), centerTextLine(42, 8, 'Xiru Events - comprovante financeiro do evento'));
  return lines.join('\n');
}

function buildPdf(content) {
  const objects = [];
  const add = (value) => {
    objects.push(value);
    return objects.length;
  };

  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const display = add('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>');
  const stream = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  const contentId = add(stream);
  const page = add(`<< /Type /Page /Parent 6 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R /F3 ${display} 0 R >> >> /Contents ${contentId} 0 R >>`);
  const pages = add(`<< /Type /Pages /Kids [${page} 0 R] /Count 1 >>`);
  const catalog = add(`<< /Type /Catalog /Pages ${pages} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return pdf;
}

export function createEventPdfBytes(context) {
  const pdf = buildPdf(buildContent(buildEventReport(context)));
  return Uint8Array.from(pdf, (char) => char.charCodeAt(0) & 0xff);
}

export function downloadEventPdf(context) {
  const blob = new Blob([createEventPdfBytes(context)], { type: 'application/pdf' });
  const link = document.createElement('a');
  const slug = String(context.event.name || 'evento')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  link.href = URL.createObjectURL(blob);
  link.download = `comprovante-${slug || 'evento'}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  globalThis.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function eventPdfPreview(context) {
  const report = buildEventReport(context);

  return `
    <div class="pdf-paper">
      <div class="pdf-logo"><img src="/src/shared/assets/xiru-events-symbol.svg" alt="Símbolo Xiru Events" /></div>
      <h2>XIRU EVENTS</h2>
      <p>COMPROVANTE DO EVENTO</p>
      <section class="pdf-event-data">
        <strong>Evento:</strong> ${escapeHtml(shortText(report.event.name, 66))}<br />
        <strong>Categoria:</strong> ${escapeHtml(shortText(report.event.category, 70))}<br />
        <strong>Data:</strong> ${escapeHtml(report.event.date)}<br />
        <strong>Local:</strong> ${escapeHtml(shortText(report.event.location, 74))}
      </section>
      <h3>Resumo financeiro</h3>
      <table><tbody>${report.summary.map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td>${formatMoney(value)}</td></tr>`).join('')}</tbody></table>
      <h3>Ajustes aplicados</h3>
      <table><tbody>${report.adjustments.map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td>${value.toFixed(2)}%</td></tr>`).join('')}</tbody></table>
      <h3>Participantes (${Math.min(report.participants.length, PARTICIPANT_LIMIT)} de ${report.participantTotal})</h3>
      <table class="pdf-detail-table"><thead><tr><th>Nome</th><th>Devido</th><th>Pago</th><th>Abatimento</th><th>Aberto</th></tr></thead><tbody>
        ${report.participants.map((row) => `<tr><td>${escapeHtml(shortText(row.name, 34))}</td><td>${formatMoney(row.due)}</td><td>${formatMoney(row.paid)}</td><td>${formatMoney(row.itemCredit)}</td><td>${formatMoney(row.outstanding)}</td></tr>`).join('')}
      </tbody></table>
      <h3>Compras (${Math.min(report.purchases.length, PURCHASE_LIMIT)} de ${report.purchaseTotal})</h3>
      <table class="pdf-detail-table"><thead><tr><th>Compra</th><th>Responsável</th><th>Total</th></tr></thead><tbody>
        ${report.purchases.map((purchase) => `<tr><td>${escapeHtml(shortText(purchase.name, 43))}</td><td>${escapeHtml(shortText(purchase.buyer, 22))}</td><td>${formatMoney(purchase.total)}</td></tr>`).join('')}
      </tbody></table>
      <small class="pdf-footer">Xiru Events - comprovante financeiro do evento</small>
    </div>
  `;
}
