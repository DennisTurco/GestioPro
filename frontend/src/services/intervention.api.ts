import { apiFetch } from './api'
import type { Intervention, InterventionRequest } from '../types'

export const InterventionAPI = {
  getAll: () => apiFetch<Intervention[]>('/interventions'),
  getAllByCustomer: (customerId: number) => apiFetch<Intervention[]>(`/interventions/customer/${customerId}`),
  getById: (id: number) => apiFetch<Intervention>(`/interventions/${id}`),
  create: (data: InterventionRequest) =>
    apiFetch<Intervention>('/interventions', { method: 'POST', body: JSON.stringify(data) }),
  complete: (id: number) =>
    apiFetch<Intervention>(`/interventions/${id}/complete`, { method: 'PATCH' }),
  updateNotes: (id: number, notes: string) =>
    apiFetch<Intervention>(`/interventions/${id}/notes`, { method: 'PATCH', body: JSON.stringify(notes) }),
}
