import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Intervention } from '../types'
import { InterventionAPI } from '../services/intervention.api'
import { useToast } from '../context/ToastContext'
import Badge from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import TablePagination from '../components/ui/TablePagination'
import ConfirmModal from '../components/ui/ConfirmModal'
import { formatDateTime, formatDuration, interventionMinutes as durationMinutes, isInterventionOpen as isOpen } from '../utils/intervention'

// 'open' = in corso (endDate null), the default view for the operators
type StatusFilter = 'open' | 'done' | ''

const PAGE_SIZE = 20

function csvCell(value: string | number | boolean | null | undefined) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`
}

export default function InterventiPage() {
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [interventions, setInterventions] = useState<Intervention[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('open')
  const [operatorFilter, setOperatorFilter] = useState('')
  const [page, setPage] = useState(1)

  const [completeTarget, setCompleteTarget] = useState<Intervention | null>(null)
  const [completing, setCompleting] = useState(false)

  useEffect(() => {
    document.title = 'Interventi | GestioPro'
    InterventionAPI.getAll()
      .then(setInterventions)
      .catch((err: unknown) =>
        showToast(err instanceof Error ? err.message : 'Errore nel caricamento degli interventi', 'error'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter, operatorFilter])

  if (loading) {
    return (
      <div className="text-center" style={{ padding: '64px 0' }}>
        <div className="spinner" />
      </div>
    )
  }

  const now = Date.now()

  const operators = Array.from(
    new Map(interventions.map((i) => [i.assignedUserId, i.assignedUserName])).entries(),
  ).sort((a, b) => a[1].localeCompare(b[1]))

  const filtered = interventions.filter((i) => {
    if (statusFilter === 'open' && !isOpen(i)) return false
    if (statusFilter === 'done' && isOpen(i)) return false
    if (operatorFilter !== '' && i.assignedUserId !== operatorFilter) return false

    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      `#${i.id}`.includes(q) ||
      (i.ticketId !== null && `#${i.ticketId}`.includes(q)) ||
      i.customerName.toLowerCase().includes(q) ||
      (i.customerCompanyName ?? '').toLowerCase().includes(q) ||
      (i.ticketSummary ?? '').toLowerCase().includes(q) ||
      (i.notes ?? '').toLowerCase().includes(q) ||
      i.assignedUserName.toLowerCase().includes(q)
    )
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const filtering = search !== '' || statusFilter !== '' || operatorFilter !== ''

  const today = new Date()
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).getTime()
  const thisMonth = interventions.filter((i) => new Date(i.startDate).getTime() >= startOfMonth)
  const completedThisMonth = thisMonth.filter((i) => !isOpen(i))

  const kpiOpen = interventions.filter(isOpen).length
  const kpiMonth = thisMonth.length
  const kpiMonthMinutes = completedThisMonth.reduce((sum, i) => sum + durationMinutes(i, now), 0)
  const kpiAvgMinutes = completedThisMonth.length > 0 ? Math.round(kpiMonthMinutes / completedThisMonth.length) : 0

  function exportCsv() {
    const header = ['Numero', 'Cliente', 'Azienda', 'Ticket', 'CategoriaTicket', 'Operatore', 'Stato', 'Inizio', 'Fine', 'DurataMinuti', 'Note']
    const rows = filtered.map((i) => [
      csvCell(i.id),
      csvCell(i.customerName),
      csvCell(i.customerCompanyName),
      csvCell(i.ticketId),
      csvCell(i.ticketSummary),
      csvCell(i.assignedUserName),
      csvCell(isOpen(i) ? 'In corso' : 'Concluso'),
      csvCell(formatDateTime(i.startDate)),
      csvCell(i.endDate ? formatDateTime(i.endDate) : ''),
      csvCell(isOpen(i) ? '' : durationMinutes(i, now)),
      csvCell(i.notes),
    ])
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'interventi.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleComplete() {
    if (!completeTarget) return
    setCompleting(true)
    try {
      const updated = await InterventionAPI.complete(completeTarget.id)
      setInterventions((prev) => prev.map((i) => (i.id === updated.id ? updated : i)))
      showToast('Intervento concluso', 'success')
      setCompleteTarget(null)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Errore nella chiusura dell'intervento", 'error')
    } finally {
      setCompleting(false)
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <h1 className="page-title"><i className="fa-solid fa-headset" /> Interventi</h1>
      </div>

      <div className="grid-4 mb-24">
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-spinner" /></div>
          <div className="kpi-label">In corso</div>
          <div className="kpi-value">{kpiOpen}</div>
          <div className="kpi-delta">&nbsp;</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-calendar-check" /></div>
          <div className="kpi-label">Iniziati questo mese</div>
          <div className="kpi-value">{kpiMonth}</div>
          <div className="kpi-delta">&nbsp;</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-clock" /></div>
          <div className="kpi-label">Tempo totale questo mese</div>
          <div className="kpi-value">{formatDuration(kpiMonthMinutes)}</div>
          <div className="kpi-delta">solo interventi conclusi</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-stopwatch" /></div>
          <div className="kpi-label">Durata media questo mese</div>
          <div className="kpi-value">{formatDuration(kpiAvgMinutes)}</div>
          <div className="kpi-delta">&nbsp;</div>
        </div>
      </div>

      <div className="card table-card">
        <div className="card-header">
          <span><i className="fa-solid fa-headset" /> Elenco interventi</span>
        </div>
        <div className="toolbar">
          <div className="search-bar">
            <i className="fa-solid fa-magnifying-glass search-icon" />
            <input
              type="text"
              className="form-control"
              placeholder="Cerca per numero, cliente, ticket, operatore o note..."
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="form-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          >
            <option value="open">In corso</option>
            <option value="done">Conclusi</option>
            <option value="">Tutti gli stati</option>
          </select>
          <select
            className="form-control"
            value={operatorFilter}
            onChange={(e) => setOperatorFilter(e.target.value)}
          >
            <option value="">Tutti gli operatori</option>
            {operators.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
          <div className="toolbar-right">
            <button className="btn btn-ghost btn-sm" onClick={exportCsv} title="Esporta CSV">
              <i className="fa-solid fa-download" /> Esporta
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState message={filtering ? 'Nessun intervento trovato' : 'Nessun intervento presente'} />
        ) : (
          <>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>N.</th>
                    <th>Cliente</th>
                    <th>Ticket</th>
                    <th>Operatore</th>
                    <th className="col-center">Stato</th>
                    <th>Inizio</th>
                    <th>Fine</th>
                    <th>Durata</th>
                    <th>Note</th>
                    <th className="col-actions">Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((i) => (
                    <tr key={i.id}>
                      <td className="text-muted">#{i.id}</td>
                      <td>
                        <strong>{i.customerName}</strong>
                        {i.customerCompanyName && <div className="text-muted" style={{ fontSize: 12 }}>{i.customerCompanyName}</div>}
                      </td>
                      <td>
                        {i.ticketId !== null ? (
                          <>
                            <span className="text-muted">#{i.ticketId}</span> {i.ticketSummary}
                          </>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td>{i.assignedUserName}</td>
                      <td className="col-center">
                        {isOpen(i)
                          ? <Badge cls="badge-warning">In corso</Badge>
                          : <Badge cls="badge-success">Concluso</Badge>}
                      </td>
                      <td>{formatDateTime(i.startDate)}</td>
                      <td>{formatDateTime(i.endDate)}</td>
                      <td>
                        {isOpen(i)
                          ? <span className="text-muted">{formatDuration(durationMinutes(i, now))}</span>
                          : formatDuration(durationMinutes(i, now))}
                      </td>
                      <td title={i.notes ?? undefined} style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {i.notes || <span className="text-muted">-</span>}
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          {isOpen(i) && (
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              title="Concludi l'intervento"
                              onClick={() => setCompleteTarget(i)}
                            >
                              <i className="fa-solid fa-flag-checkered" />
                            </button>
                          )}
                          {i.ticketId !== null && (
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              title="Apri il ticket"
                              onClick={() => navigate(`/ticket/${i.ticketId}`)}
                            >
                              <i className="fa-solid fa-ticket" />
                            </button>
                          )}
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            title="Apri la scheda cliente"
                            onClick={() => navigate(`/clienti/${i.customerId}`)}
                          >
                            <i className="fa-solid fa-user" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination page={currentPage} totalPages={totalPages} totalItems={filtered.length} pageSize={PAGE_SIZE} itemLabel="interventi" onPageChange={setPage} />
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={completeTarget !== null}
        onClose={() => setCompleteTarget(null)}
        onConfirm={handleComplete}
        title="Concludi intervento"
        buttonText="Concludi"
        danger={false}
        message={completeTarget ? `Vuoi concludere l'intervento #${completeTarget.id} per ${completeTarget.customerName}? La data di fine sarà quella attuale.` : ''}
        loading={completing}
      />
    </div>
  )
}
