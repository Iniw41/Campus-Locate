// Student consultation calls to the backend (data lives in Supabase).
import { api } from './client.js';

export const fetchSlotAvailability = (officeId, date) =>
  api(`/user/consultations/availability?officeId=${encodeURIComponent(officeId)}&date=${encodeURIComponent(date)}`).then((d) => d.slots);

export const fetchMyConsultations = () => api('/user/consultations').then((d) => d.consultations);

export const requestConsultation = (payload) => api('/user/consultations', { method: 'POST', body: payload }).then((d) => d.consultation);

export const cancelMyConsultation = (id) => api(`/user/consultations/${id}/cancel`, { method: 'PATCH' }).then((d) => d.consultation);
