import { apiFetch } from './api'
import type { PortalDashboard, PortalTicket, PortalTicketRequest } from '../types'

export const PortalAPI = {
  dashboard: () => apiFetch<PortalDashboard>('/portal/dashboard'),
  requestContract: () => apiFetch<void>('/portal/contract-request', { method: 'POST' }),
  createTicket: (data: PortalTicketRequest) =>
    apiFetch<PortalTicket>('/portal/tickets', { method: 'POST', body: JSON.stringify(data) }),
}