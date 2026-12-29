export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function check(condition, message, status = 400) {
  if (!condition) throw new HttpError(status, message);
}

export function str(value, label, { optional = false, max = 150 } = {}) {
  if (optional && (value === undefined || value === null || value === '')) return '';
  check(typeof value === 'string', `${label} must be text.`);
  const text = value.trim();
  check((optional || text.length > 0) && text.length <= max && !text.includes('\0'), `Enter a valid ${label.toLowerCase()} (up to ${max} characters).`);
  return text;
}

// Syllabuses are documents. Bound the request in bytes at the HTTP boundary.
export function syllabusText(value, optional = false) {
  if (optional && value == null) return '';
  check(typeof value === 'string', 'The syllabus must be text.');
  const text = value.trim();
  check((optional || text.length > 0) && !text.includes('\0'), 'Enter valid syllabus text.');
  return text;
}

export function resourceLink(value) {
  const text=str(value,'Resource link',{optional:true,max:1500});
  if(!text)return '';
  const url=URL.parse(text);
  check(url?.protocol==='https:'&&!url.username&&!url.password,'Use an HTTPS link without login credentials.');
  return url.href;
}

export function choice(value, choices, label) {
  check(choices.includes(value), `Choose a valid ${label.toLowerCase()}.`);
  return value;
}

export function email(value, optional = false) {
  const text = str(value, 'Email', { optional, max: 180 }).toLowerCase();
  check((optional && !text) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text), 'Enter a valid email address.');
  return text;
}

export function date(value, label = 'Date') {
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), `Enter a valid ${label.toLowerCase()}.`);
  const stamp = new Date(value + 'T12:00:00Z');
  check(Number.isFinite(+stamp) && stamp.toISOString().slice(0, 10) === value && value >= '1900-01-01', `Enter a valid ${label.toLowerCase()}.`);
  return value;
}

export function period(value) {
  check(typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value >= '1900-01', 'Choose a valid fee month.');
  return value;
}

export function time(value) {
  check(typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value), 'Enter a valid class time.');
  return value;
}

export function whole(value, label, min, max) {
  check((typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))) && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max, `Enter a valid ${label.toLowerCase()}.`);
  return Number(value);
}

export function paise(value, allowZero = false) {
  check(typeof value === 'string' && /^\d{1,7}(?:\.\d{1,2})?$/.test(value), 'Enter a rupee amount with up to two decimal places.');
  const [rupees, cents = ''] = value.split('.');
  const amount = Number(rupees) * 100 + Number(cents.padEnd(2, '0'));
  check(amount > 0 || allowZero, 'Amount must be greater than zero.');
  return amount;
}

export function today(zone = 'Asia/Kolkata', instant = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
}

export function addDays(value, days) {
  const stamp = new Date(value + 'T12:00:00Z');
  stamp.setUTCDate(stamp.getUTCDate() + days);
  return stamp.toISOString().slice(0, 10);
}

export function shiftMonth(value, months) {
  const stamp = new Date(value.slice(0, 7) + '-01T12:00:00Z');
  stamp.setUTCMonth(stamp.getUTCMonth() + months);
  return stamp.toISOString().slice(0, 7);
}
