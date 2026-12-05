// Small helpers that turn database rows into the JSON shapes the frontends already expect.
import { config } from '../config/index.js';

const dateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit' });

// "2026-12-07" and "09:05 AM", in the school's timezone.
export const stampOf = (iso) => {
  const d = new Date(iso);
  return { date: dateFmt.format(d), time: timeFmt.format(d) };
};

export const historyOf = (rows = []) =>
  rows.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).map((h) => ({ action: h.action, name: h.actor_name, ...stampOf(h.created_at) }));

// Postgres returns "09:00:00" for time columns; we store plain 'HH:MM' text so this is a no-op safety net.
export const hhmm = (t) => (typeof t === 'string' ? t.slice(0, 5) : t);

export const numId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
