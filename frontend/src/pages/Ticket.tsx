import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Ticket,
  TICKET_STATUS_INFO,
  TICKET_URGENCY_INFO,
  TicketStatus,
  TicketUrgency,
} from '../types'
import { TicketAPI } from '../services/ticket.api'
import { formatDate } from '../utils/date'
import { formatCurrency } from '../utils/currency'
import { hasActiveTextSelection } from '../utils/dom'
import { useToast } from '../context/ToastContext'
import Badge from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import TablePagination from '../components/ui/TablePagination'

// 'open' = TODO + INPROGRESS, the default view for the operators
type StatusFilter = TicketStatus | 'open' | ''

const PAGE_SIZE = 20

function isOpen(t: Ticket) {
  return t.ticketStatus === TicketStatus.TODO || t.ticketStatus === TicketStatus.INPROGRESS
}

function csvCell(value: string | number | boolean | null | undefined) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`
}

export default function TicketPage() {
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('open')
  const [urgencyFilter, setUrgencyFilter] = useState<TicketUrgency | ''>('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    document.title = 'Ticket | GestioPro'
    TicketAPI.getAll()
      .then(setTickets)
      .catch((err: unknown) =>
        showToast(err instanceof Error ? err.message : 'Errore nel caricamento dei ticket', 'error'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter, urgencyFilter])

  if (loading) {
    return (
      <div className="text-center" style={{ padding: '64px 0' }}>
        <div className="spinner" />
      </div>
    )
  }

  const filtered = tickets.filter((t) => {
    if (statusFilter === 'open' && !isOpen(t)) return false
    if (statusFilter !== 'open' && statusFilter !== '' && t.ticketStatus !== statusFilter) return false
    if (urgencyFilter !== '' && t.ticketUrgency !== urgencyFilter) return false

    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      `#${t.id}`.includes(q) ||
      t.summary.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.customerName.toLowerCase().includes(q) ||
      (t.customerCompanyName ?? '').toLowerCase().includes(q) ||
      t.requestingUserName.toLowerCase().includes(q) ||
      (t.assignedUserName ?? '').toLowerCase().includes(q)
    )
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const filtering = search !== '' || statusFilter !== '' || urgencyFilter !== ''

  const openTickets = tickets.filter(isOpen)
  const kpiTodo = tickets.filter((t) => t.ticketStatus === TicketStatus.TODO).length
  const kpiInProgress = tickets.filter((t) => t.ticketStatus === TicketStatus.INPROGRESS).length
  const kpiUrgent = openTickets.filter((t) => t.ticketUrgency >= TicketUrgency.HIGH).length
  const kpiUnassigned = openTickets.filter((t) => !t.assignedUserId).length

  function exportCsv() {
    const header = ['Numero', 'Cliente', 'Azienda', 'Categoria', 'Descrizione', 'Urgenza', 'Stato', 'ApertoDa', 'AssegnatoA', 'SottoContratto', 'Costo', 'DataApertura', 'DataChiusura', 'UltimaModifica']
    const rows = filtered.map((t) => [
      csvCell(t.id),
      csvCell(t.customerName),
      csvCell(t.customerCompanyName),
      csvCell(t.summary),
      csvCell(t.description),
      csvCell(TICKET_URGENCY_INFO[t.ticketUrgency]?.text),
      csvCell(TICKET_STATUS_INFO[t.ticketStatus]?.text),
      csvCell(t.requestingUserName),
      csvCell(t.assignedUserName),
      csvCell(t.underContract),
      csvCell(t.ticketCostAmount),
      csvCell(formatDate(t.createdDate)),
      csvCell(t.resolutionDate ? formatDate(t.resolutionDate) : ''),
      csvCell(formatDate(t.lastUpdateDate)),
    ])
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'ticket.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  function goToTicket(t: Ticket) {
    navigate(`/ticket/${t.id}`)
  }

  function goToCustomer(t: Ticket) {
    navigate(`/clienti/${t.customerId}`)
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <h1 className="page-title"><i className="fa-solid fa-ticket" /> Ticket</h1>
      </div>

      <div className="grid-4 mb-24">
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-inbox" /></div>
          <div className="kpi-label">Da fare</div>
          <div className="kpi-value">{kpiTodo}</div>
          <div className="kpi-delta">&nbsp;</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-spinner" /></div>
          <div className="kpi-label">In corso</div>
          <div className="kpi-value">{kpiInProgress}</div>
          <div className="kpi-delta">&nbsp;</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-triangle-exclamation" /></div>
          <div className="kpi-label">Aperti con urgenza alta o critica</div>
          <div className="kpi-value">{kpiUrgent}</div>
          <div className="kpi-delta">&nbsp;</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-user-slash" /></div>
          <div className="kpi-label">Aperti non assegnati</div>
          <div className="kpi-value">{kpiUnassigned}</div>
          <div className="kpi-delta">&nbsp;</div>
        </div>
      </div>

      <div className="card table-card">
        <div className="card-header">
          <span><i className="fa-solid fa-ticket" /> Elenco ticket</span>
        </div>
        <div className="toolbar">
          <div className="search-bar">
            <i className="fa-solid fa-magnifying-glass search-icon" />
            <input
              type="text"
              className="form-control"
              placeholder="Cerca per numero, cliente, categoria o descrizione..."
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="form-control"
            value={statusFilter}
            onChange={(e) => {
              const v = e.target.value
              setStatusFilter(v === '' || v === 'open' ? v : (Number(v) as TicketStatus))
            }}
          >
            <option value="open">Aperti</option>
            <option value="">Tutti gli stati</option>
            {[TicketStatus.TODO, TicketStatus.INPROGRESS, TicketStatus.DONE, TicketStatus.REJECTED].map((s) => (
              <option key={s} value={s}>{TICKET_STATUS_INFO[s].text}</option>
            ))}
          </select>
          <select
            className="form-control"
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value === '' ? '' : (Number(e.target.value) as TicketUrgency))}
          >
            <option value="">Tutte le urgenze</option>
            {[TicketUrgency.LOW, TicketUrgency.MEDIUM, TicketUrgency.HIGH, TicketUrgency.CRITICAL].map((u) => (
              <option key={u} value={u}>{TICKET_URGENCY_INFO[u].text}</option>
            ))}
          </select>
          <div className="toolbar-right">
            <button className="btn btn-ghost btn-sm" onClick={exportCsv} title="Esporta CSV">
              <i className="fa-solid fa-download" /> Esporta
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState message={filtering ? 'Nessun ticket trovato' : 'Nessun ticket presente'} />
        ) : (
          <>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>N.</th>
                    <th>Cliente</th>
                    <th>Categoria</th>
                    <th className="col-center">Urgenza</th>
                    <th className="col-center">Stato</th>
                    <th>Aperto da</th>
                    <th>Assegnato a</th>
                    <th className="col-center">Sotto contratto</th>
                    <th>Costo</th>
                    <th>Data apertura</th>
                    <th>Ultima modifica</th>
                    <th className="col-actions">Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((t) => (
                    <tr key={t.id} className="row-clickable" onClick={() => { if (!hasActiveTextSelection()) goToTicket(t) }}>
                      <td className="text-muted">#{t.id}</td>
                      <td>
                        <strong>{t.customerName}</strong>
                        {t.customerCompanyName && <div className="text-muted" style={{ fontSize: 12 }}>{t.customerCompanyName}</div>}
                      </td>
                      <td title={t.description}>{t.summary}</td>
                      <td className="col-center">
                        {TICKET_URGENCY_INFO[t.ticketUrgency] && (
                          <Badge cls={TICKET_URGENCY_INFO[t.ticketUrgency].cls}>{TICKET_URGENCY_INFO[t.ticketUrgency].text}</Badge>
                        )}
                      </td>
                      <td className="col-center">
                        {TICKET_STATUS_INFO[t.ticketStatus] && (
                          <Badge cls={TICKET_STATUS_INFO[t.ticketStatus].cls}>{TICKET_STATUS_INFO[t.ticketStatus].text}</Badge>
                        )}
                      </td>
                      <td>{t.requestingUserName}</td>
                      <td>{t.assignedUserName ?? <span className="text-muted">Non assegnato</span>}</td>
                      <td className="col-center">
                        <i className={t.underContract ? 'fa-solid fa-circle-check icon-yes' : 'fa-solid fa-circle-xmark icon-no'} />
                      </td>
                      <td>{t.ticketCostAmount != null ? formatCurrency(t.ticketCostAmount) : <span className="text-muted">-</span>}</td>
                      <td>{formatDate(t.createdDate)}</td>
                      <td>{formatDate(t.lastUpdateDate)}</td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            title="Apri il ticket"
                            onClick={(e) => { e.stopPropagation(); goToTicket(t) }}
                          >
                            <i className="fa-solid fa-eye" />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            title="Apri la scheda cliente"
                            onClick={(e) => { e.stopPropagation(); goToCustomer(t) }}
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
            <TablePagination page={currentPage} totalPages={totalPages} totalItems={filtered.length} pageSize={PAGE_SIZE} itemLabel="ticket" onPageChange={setPage} />
          </>
        )}
      </div>
    </div>
  )
}
