// Admin consultation calls to the backend (data lives in Supabase).
import { api } from './client.js';

export const fetchAdminConsultations = () => api('/admin/consultations').then((d) => d.consultations);

// Returns { consultation, declinedCount }.
export const changeConsultationStatus = (id, { status, adminNote, autoDeclineConflicts }) =>
  api(`/admin/consultations/${id}/status`, { method: 'PATCH', body: { status, adminNote, autoDeclineConflicts } });

export const cancelConsultationAsAdmin = (id, reason) =>
  api(`/admin/consultations/${id}/cancel`, { method: 'PATCH', body: { reason } }).then((d) => d.consultation);
