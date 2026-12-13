import type { Intervention } from '../types'

// "in corso" = endDate null
export function isInterventionOpen(i: Intervention) {
  return i.endDate === null
}

// the duration is never stored: it comes from the dates (until now if still in progress)
export function interventionMinutes(i: Intervention, now: number = Date.now()) {
  const end = i.endDate ? new Date(i.endDate).getTime() : now
  return Math.max(0, Math.round((end - new Date(i.startDate).getTime()) / 60000))
}

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`
}

export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return '-'
  return new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })
}
