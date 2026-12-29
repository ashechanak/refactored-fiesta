const paths = {
  book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  fire:'<path d="M11 2c3 2 5 6 4 10l3-3q6 12-6 13Q1 21 6 10l2 4q4-5 3-12Z"/>',
  video:'<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-4v12l-6-4"/>',
  play:'<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4Z"/>',
  chat:'<path d="M4 18 2 22l7-2a10 9 0 1 0-5-2Z"/>',
  beaker:'<path d="M8 3h8M10 3v7l-7 11h18l-7-11V3M7 15h10"/>',
  atom:'<ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(45 12 12)"/><ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-45 12 12)"/><circle cx="12" cy="12" r="1"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/>',
  admissions: '<path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8M8 16h5m-5-5h3m6-5h6m-3-3v6"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7l10-5Zm10 10-10 5-10-5m20 5-10 5-10-5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4m-5 3h18m-13 5h2m4 0h2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  attendance: '<rect x="4" y="5" width="16" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m8 14 3 3 5-6"/>',
  wallet: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18m-6 5h3"/>',
  report: '<path d="M4 3v17h17M8 15v-3m5 3V8m5 7v-5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10m-8 13a2 2 0 0 0 4 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M4.9 4.9 7 7m10 10 2.1 2.1M2 12h3m14 0h3M4.9 19.1 7 17M17 7l2.1-2.1"/><circle cx="12" cy="12" r="7"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  upRight: '<path d="M7 17 17 7M7 7h10v10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3m9-8h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  moon: '<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  filter: '<path d="M4 7h16M7 12h10m-7 5h4"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/>',
  print: '<path d="M6 9V3h12v6m0 8h3V9H3v8h3m0-3h12v7H6zM17 12h1"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 10v6m0-9h.01"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  school: '<path d="m2 8 10-5 10 5-10 5-10-5Zm4 3v6c4 3 8 3 12 0v-6m4-3v7"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  spark: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/>',
};

export const icon = (name, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.grid}</svg>`;
export const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
export const cap = value => String(value ?? '').replace(/^./u, first => first.toLocaleUpperCase());
export const initials = value => String(value || 'Aptilore').trim().split(/\s+/).slice(0, 2).map(word => [...word][0]).join('').toUpperCase();
export const currency = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR',
  minimumFractionDigits: value % 100 ? 2 : 0, maximumFractionDigits: 2 }).format((value ?? 0) / 100);
export const number = value => new Intl.NumberFormat('en-IN').format(value ?? 0);
export const dt = (value, options = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'UTC' }).format(new Date(value.slice(0, 10) + 'T12:00:00Z'));
export const monthLabel = (value, short = false) => dt(value + '-01', short ? { month: 'short' } : { month: 'long', year: 'numeric' });
export const shortTime = value => {
  const [hour, minute] = value.split(':');
  return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) >= 12 ? 'PM' : 'AM'}`;
};
export const status = value => `<span class="status status-${esc(value)}"><i></i>${esc(cap(value))}</span>`;
export const empty = (message, symbol = 'grid') => `<div class="empty">${icon(symbol, 26)}<p>${esc(message)}</p></div>`;

export function button(label, action, { symbol, type = 'secondary', id, title, disabled = false } = {}) {
  return `<button type="button" class="button ${type}" data-action="${esc(action)}"${id === undefined ? '' : ` data-id="${esc(id)}"`}${title ? ` title="${esc(title)}"` : ''}${disabled ? ' disabled' : ''}>${symbol ? icon(symbol, 17) : ''}${label ? `<span>${esc(label)}</span>` : ''}</button>`;
}

export const linkButton = (label, href, symbol = 'download') => `<a class="button secondary" href="${esc(href)}">${icon(symbol, 16)}${esc(label)}</a>`;
export const options = (rows, value = '', placeholder) =>
  (placeholder === undefined ? '' : `<option value="">${esc(placeholder)}</option>`) + rows.map(row => {
    const [id, label] = Array.isArray(row) ? row : typeof row === 'string' ? [row, cap(row)] : [row.id, row.name || ('Unnamed #' + row.id)];
    return `<option value="${esc(id)}"${String(id) === String(value) ? ' selected' : ''}>${esc(label)}</option>`;
  }).join('');

export function field(label, name, config = {}) {
  const { type = 'text', value = '', required = true, rows, placeholder, wide = false, multiple = false, min, max, step, maxlength } = config;
  const attributes = ` name="${esc(name)}"${required ? ' required' : ''}${placeholder && !rows ? ` placeholder="${esc(placeholder)}"` : ''}${maxlength ? ` maxlength="${maxlength}"` : ''}`;
  const control = type === 'textarea'
    ? `<textarea${attributes} rows="4">${esc(value)}</textarea>`
    : type === 'checkbox'
      ? `<input type="checkbox" name="${esc(name)}"${value ? ' checked' : ''}>`
      : rows
        ? `<select${attributes}${multiple ? ' multiple size="5"' : ''}>${options(rows, value, placeholder)}</select>`
        : `<input type="${esc(type)}"${attributes} value="${esc(value)}"${min !== undefined ? ` min="${esc(min)}"` : ''}${max !== undefined ? ` max="${esc(max)}"` : ''}${step ? ` step="${esc(step)}"` : ''}${type === 'password' ? ' autocomplete="new-password"' : ''}>`;
  return type === 'checkbox'
    ? `<label class="checkbox ${wide ? 'wide' : ''}">${control}<span>${esc(label)}</span></label>`
    : `<label class="field ${wide ? 'wide' : ''}"><span>${esc(label)}</span>${control}</label>`;
}

export function table(headers, rows, message = 'No records for this view.') {
  if (!rows.length) return empty(message);
  return `<div class="table-wrap" tabindex="0"><table><thead><tr>${headers.map(head => `<th scope="col">${esc(head)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${cell ?? '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="search-empty" hidden>No matching records.</p>`;
}

export const person = (name, subtitle, index = 0) => `<div class="person"><span class="avatar shade-${index % 4}">${esc(initials(name))}</span><span><strong>${esc(name)}</strong>${subtitle ? `<small>${esc(subtitle)}</small>` : ''}</span></div>`;
export const brand = (institute, sub = 'Institute workspace') => `<div class="brand"><img src="${esc(institute?.logo_url || '/icon.svg')}" width="40" height="40" alt=""><div><strong>Aptilore</strong><small>${esc(sub)}</small></div></div>`;
export const heroArt = () => `<div class="hero-art" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="orbit orbit-three"></div><div class="orbit-line"></div><div class="orbit-mark"><span></span><i></i></div><i class="star star-a"></i><i class="star star-b"></i><i class="star star-c"></i><i class="star star-d"></i></div>`;
