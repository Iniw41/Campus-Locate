// Teller queue in Supabase (transaction_types, tellers, queue_tickets).
// Each teller can serve up to `seats` tickets at once; waiting tickets are served first come, first served.
import { supabase, must, httpError } from '../db/supabase.js';
import { config } from '../config/index.js';

const MIN = 60 * 1000;
const OPEN_HOUR = Number(process.env.QUEUE_OPEN_HOUR ?? 8);
const CLOSE_HOUR = Number(process.env.QUEUE_CLOSE_HOUR ?? 17);
const NUMBER_WRAP = 99; // numbers go 001-099, then start over, like a real queue machine
const SELECT = '*, type:transaction_types(label, min_minutes, max_minutes)';

const todayYmd = () => new Date().toLocaleDateString('en-CA', { timeZone: config.timezone });
const hourNow = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
const midMinutes = (t) => Math.round((t.min_minutes + t.max_minutes) / 2);
const hourLabel = (h) => `${h % 12 === 0 ? 12 : h % 12}:00 ${h % 24 < 12 ? 'AM' : 'PM'}`;

const toTicket = (r) => ({
  id: r.id,
  number: r.number,
  type: r.type?.label,
  code: r.transaction_code,
  status: r.status,
  teller: r.teller_id,
  seat: r.seat,
  studentId: r.student_id,
  arrival: new Date(r.arrived_at).getTime(),
  startedAt: r.started_at ? new Date(r.started_at).getTime() : null,
  endedAt: r.ended_at ? new Date(r.ended_at).getTime() : null,
  expectedMs: (r.expected_minutes || 0) * MIN,
});

export async function getTransactionTypes() {
  return must(await supabase.from('transaction_types').select('*').order('code')).map((t) => ({
    code: t.code, label: t.label, weight: t.weight, minutes: [t.min_minutes, t.max_minutes],
  }));
}

// Same shape the dashboard board already uses: tellers with seats, the waiting line, and headline numbers.
export async function getSnapshot(now = Date.now()) {
  const day = todayYmd();
  const tellerRows = must(await supabase.from('tellers').select('*').eq('is_active', true).order('id'));
  const open = must(await supabase.from('queue_tickets').select(SELECT).eq('ticket_date', day).in('status', ['waiting', 'processing']).order('arrived_at'));
  const { count: served, error } = await supabase.from('queue_tickets').select('id', { count: 'exact', head: true }).eq('ticket_date', day).eq('status', 'served');
  if (error) must({ error });

  const processing = open.filter((t) => t.status === 'processing').map(toTicket);
  const waitingRows = open.filter((t) => t.status === 'waiting');

  const tellers = tellerRows.map((t) => {
    const seats = Array.from({ length: t.seats }, () => null);
    for (const p of processing.filter((x) => x.teller === t.id)) {
      if (p.seat < t.seats) {
        const remainingMs = Math.max(0, p.startedAt + p.expectedMs - now);
        seats[p.seat] = { ...p, progress: p.expectedMs ? Math.min(1, (now - p.startedAt) / p.expectedMs) : 0, remainingMs };
      }
    }
    return { id: t.id, name: t.name, seats, busy: seats.filter(Boolean).length };
  });

  // Estimated wait: each waiting ticket takes the seat that frees up first.
  const freeAt = [];
  for (const t of tellers) for (const s of t.seats) freeAt.push(s ? Math.max(now, s.startedAt + s.expectedMs) : now);
  const waiting = waitingRows.map((r, i) => {
    freeAt.sort((a, b) => a - b);
    const start = freeAt.length ? freeAt[0] : now;
    if (freeAt.length) freeAt[0] = start + midMinutes(r.type) * MIN;
    return { ...toTicket(r), position: i + 1, waitMs: Math.max(0, start - now) };
  });

  const hour = hourNow();
  return {
    open: hour >= OPEN_HOUR && hour < CLOSE_HOUR,
    hoursLabel: `${hourLabel(OPEN_HOUR)} – ${hourLabel(CLOSE_HOUR)}`,
    capacity: tellerRows.reduce((sum, t) => sum + t.seats, 0),
    seatsPerTeller: tellerRows[0]?.seats || 5,
    serverTime: now,
    tellers,
    waiting,
    stats: { waiting: waiting.length, processing: processing.length, served: served || 0, nextUp: waiting[0]?.number || null },
  };
}

export async function getTicketById(id) {
  const rows = must(await supabase.from('queue_tickets').select(SELECT).eq('id', id).limit(1));
  return rows[0] || null;
}

// Issue the next number for a transaction type, e.g. P-014. Retries if two people take a number at the same instant.
export async function issueTicket(code, studentId = null) {
  const types = must(await supabase.from('transaction_types').select('code').eq('code', code));
  if (!types[0]) throw httpError(400, 'Please choose a valid transaction type.');
  const day = todayYmd();
  for (let attempt = 0; attempt < 4; attempt++) {
    const last = must(await supabase.from('queue_tickets').select('sequence').eq('ticket_date', day).eq('transaction_code', code).order('sequence', { ascending: false }).limit(1));
    const sequence = (last[0]?.sequence || 0) + 1;
    const number = `${code}-${String(((sequence - 1) % NUMBER_WRAP) + 1).padStart(3, '0')}`;
    const { data, error } = await supabase.from('queue_tickets').insert({ ticket_date: day, transaction_code: code, sequence, number, student_id: studentId }).select(SELECT);
    if (!error) return data[0];
    if (error.code !== '23505') must({ error });
  }
  throw httpError(409, 'The queue is busy. Please try again.');
}

// A student's own active ticket, with their place in line.
export async function getActiveTicketFor(studentId) {
  const rows = must(await supabase.from('queue_tickets').select(SELECT).eq('student_id', studentId).eq('ticket_date', todayYmd()).in('status', ['waiting', 'processing']).limit(1));
  if (!rows[0]) return null;
  const snap = await getSnapshot();
  const waiting = snap.waiting.find((w) => w.id === rows[0].id);
  return { ...toTicket(rows[0]), position: waiting?.position || null, waitMs: waiting?.waitMs ?? 0 };
}

// Staff: send a waiting ticket to a teller's first free seat.
export async function callTicket(ticketId, tellerId) {
  const ticket = await getTicketById(ticketId);
  if (!ticket) throw httpError(404, 'Ticket not found.');
  if (ticket.status !== 'waiting') throw httpError(400, 'Only a waiting ticket can be called.');
  const teller = must(await supabase.from('tellers').select('*').eq('id', tellerId).eq('is_active', true).limit(1))[0];
  if (!teller) throw httpError(400, 'Please choose a valid teller.');

  const busy = must(await supabase.from('queue_tickets').select('seat').eq('teller_id', teller.id).eq('status', 'processing')).map((r) => r.seat);
  const seat = Array.from({ length: teller.seats }, (_, i) => i).find((i) => !busy.includes(i));
  if (seat === undefined) throw httpError(409, `${teller.name} has no free seat right now.`);

  const { data, error } = await supabase
    .from('queue_tickets')
    .update({ status: 'processing', teller_id: teller.id, seat, started_at: new Date().toISOString(), expected_minutes: midMinutes(ticket.type) })
    .eq('id', ticketId).eq('status', 'waiting').select(SELECT);
  if (error?.code === '23505') throw httpError(409, 'That seat was just taken. Please try again.');
  must({ data, error });
  if (!data[0]) throw httpError(409, 'That ticket was already called.');
  return { ticket: data[0], teller };
}

export async function callNext(tellerId) {
  const next = must(await supabase.from('queue_tickets').select('id').eq('ticket_date', todayYmd()).eq('status', 'waiting').order('arrived_at').limit(1))[0];
  if (!next) throw httpError(404, 'No one is waiting.');
  return callTicket(next.id, tellerId);
}

async function finish(id, from, to) {
  const rows = must(await supabase.from('queue_tickets').update({ status: to, ended_at: new Date().toISOString() }).eq('id', id).in('status', from).select(SELECT));
  if (!rows[0]) throw httpError(404, 'Ticket not found or already closed.');
  return rows[0];
}
export const completeTicket = (id) => finish(id, ['processing'], 'served');
export const cancelTicket = (id) => finish(id, ['waiting', 'processing'], 'cancelled');
