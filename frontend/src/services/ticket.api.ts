import { apiFetch } from './api'
import type { Ticket, TicketRequest } from '../types'

export const TicketAPI = {
  getAll: () => apiFetch<Ticket[]>('/tickets'),
  getAllByCustomer: (customerId: number) => apiFetch<Ticket[]>(`/tickets/customer/${customerId}`),
  getById: (id: number) => apiFetch<Ticket>(`/tickets/${id}`),
  create: (data: TicketRequest) =>
    apiFetch<Ticket>('/tickets', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: TicketRequest) =>
    apiFetch<Ticket>(`/tickets/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
}
