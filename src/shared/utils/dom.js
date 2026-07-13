export function qs(selector, root = document) {
  return root.querySelector(selector);
}

export function qsa(selector, root = document) {
  return [...root.querySelectorAll(selector)];
}

export function setView(html) {
  qs('#app').innerHTML = html;
}

export function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function percentageClass(value) {
  const percentage = Math.max(0, Math.min(100, Number(value) || 0));
  return `percentage-${Math.round(percentage / 5) * 5}`;
}
