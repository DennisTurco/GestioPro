import { apiFetch } from './api'
import type { PortalDashboard } from '../types'

export const PortalAPI = {
  dashboard: () => apiFetch<PortalDashboard>('/portal/dashboard'),
  requestContract: () => apiFetch<void>('/portal/contract-request', { method: 'POST' }),
}