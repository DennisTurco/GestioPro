import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Ticket,
  TicketRequest,
  TicketStatus,
  TicketUrgency,
  TICKET_STATUS_INFO,
  TICKET_URGENCY_INFO,
  User,
  UserRole,
} from '../types'
import { TicketAPI } from '../services/ticket.api'
import { UserAPI } from '../services/user.api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { formatDate } from '../utils/date'
import { formatCurrency, normalizeDecimalInput } from '../utils/currency'
import Badge from '../components/ui/Badge'
import ConfirmModal from '../components/ui/ConfirmModal'
import EmptyState from '../components/ui/EmptyState'

// the editable part of the ticket: the request itself (category, description) stays as the customer wrote it
interface TicketForm {
  assignedUserId: string
  ticketUrgency: TicketUrgency
  underContract: boolean
  ticketCostAmount: string
  notes: string
  resolvingNotes: string
}

function toForm(t: Ticket): TicketForm {
  return {
    assignedUserId: t.assignedUserId ?? '',
    ticketUrgency: t.ticketUrgency,
    underContract: t.underContract,
    ticketCostAmount: t.ticketCostAmount != null ? String(t.ticketCostAmount) : '',
    notes: t.notes ?? '',
    resolvingNotes: t.resolvingNotes ?? '',
  }
}

function isClosed(status: TicketStatus) {
  return status === TicketStatus.DONE || status === TicketStatus.REJECTED
}

export default function TicketDettaglio() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { showToast } = useToast()

  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [form, setForm] = useState<TicketForm | null>(null)
  const [operators, setOperators] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    Promise.all([TicketAPI.getById(Number(id)), UserAPI.getAll()])
      .then(([t, users]) => {
        setTicket(t)
        setForm(toForm(t))
        setOperators(users.filter((u) => u.userRole !== UserRole.Customer))
        document.title = `Ticket #${t.id} | GestioPro`
      })
      .catch((err: unknown) =>
        showToast(err instanceof Error ? err.message : 'Impossibile caricare il ticket', 'error'))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="text-center" style={{ padding: '64px 0' }}>
        <div className="spinner" />
      </div>
    )
  }

  if (!ticket || !form) {
    return <EmptyState message="Ticket non trovato" actionLabel="Torna ai ticket" onAction={() => navigate('/ticket')} />
  }

  const t = ticket
  const f = form
  const closed = isClosed(t.ticketStatus)
  const assignedToMe = !!user && t.assignedUserId === user.id
  const dirty = JSON.stringify(f) !== JSON.stringify(toForm(t))

  // active operators, plus the current assignee even if disabled so the select doesn't lose it
  const assignable = operators.filter((u) => !u.isDisabled || u.id === t.assignedUserId)

  /** Saves the form together with the given changes (status, assignee): one request, one audit entry */
  async function save(overrides: Partial<TicketRequest> = {}, successMessage = 'Ticket aggiornato') {
    const cost = f.ticketCostAmount.trim()
    if (!f.underContract && cost !== '' && (isNaN(Number(cost)) || Number(cost) < 0)) {
      showToast('Il costo deve essere un numero positivo', 'warning')
      return
    }

    const payload: TicketRequest = {
      customerId: t.customerId,
      requestingUserId: t.requestingUserId,
      assignedUserId: f.assignedUserId || null,
      summary: t.summary,
      description: t.description,
      notes: f.notes.trim() || null,
      resolvingNotes: f.resolvingNotes.trim() || null,
      ticketStatus: t.ticketStatus,
      ticketUrgency: f.ticketUrgency,
      createdDate: t.createdDate,
      resolutionDate: t.resolutionDate,
      lastUpdateDate: t.lastUpdateDate,
      ticketCostAmount: f.underContract || cost === '' ? null : Number(cost),
      underContract: f.underContract,
      ...overrides,
    }

    setSaving(true)
    try {
      const updated = await TicketAPI.update(t.id, payload)
      setTicket(updated)
      setForm(toForm(updated))
      showToast(successMessage, 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Errore durante il salvataggio', 'error')
    } finally {
      setSaving(false)
    }
  }

  function assignToMe() {
    if (!user) return
    save({ assignedUserId: user.id }, 'Ticket assegnato a te')
  }

  function takeCharge() {
    if (!user) return
    save({ assignedUserId: t.assignedUserId ?? user.id, ticketStatus: TicketStatus.INPROGRESS }, 'Ticket preso in carico')
  }

  function complete() {
    if (!f.resolvingNotes.trim()) {
      showToast('Scrivi le note di risoluzione prima di completare il ticket', 'warning')
      document.getElementById('tck-resolving-notes')?.focus()
      return
    }
    save({ ticketStatus: TicketStatus.DONE }, 'Ticket completato')
  }

  async function reject() {
    await save({ ticketStatus: TicketStatus.REJECTED }, 'Ticket annullato')
    setRejectOpen(false)
  }

  function reopen() {
    save({ ticketStatus: TicketStatus.INPROGRESS }, 'Ticket riaperto')
  }

  const status = TICKET_STATUS_INFO[t.ticketStatus]
  const urgency = TICKET_URGENCY_INFO[t.ticketUrgency]

  const infoFields: { label: string; value: React.ReactNode }[] = [
    {
      label: 'Cliente',
      value: (
        <a href={`/clienti/${t.customerId}`} onClick={(e) => { e.preventDefault(); navigate(`/clienti/${t.customerId}`) }}>
          {t.customerName}{t.customerCompanyName ? ` · ${t.customerCompanyName}` : ''}
        </a>
      ),
    },
    { label: 'Aperto da', value: t.requestingUserName },
    { label: 'Assegnato a', value: t.assignedUserName ?? <span className="text-muted">Non assegnato</span> },
    { label: 'Data apertura', value: formatDate(t.createdDate) },
    { label: 'Ultima modifica', value: formatDate(t.lastUpdateDate) },
    { label: 'Data chiusura', value: t.resolutionDate ? formatDate(t.resolutionDate) : <span className="text-muted">—</span> },
    { label: 'Sotto contratto', value: t.underContract ? 'Sì' : 'No' },
    { label: 'Costo', value: t.ticketCostAmount != null ? formatCurrency(t.ticketCostAmount) : <span className="text-muted">—</span> },
  ]

  return (
    <div>
      {/* BARRA AZIONI */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost" onClick={() => navigate('/ticket')}>
          <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} />
          Ticket
        </button>
        <div className="row-actions" style={{ flexWrap: 'wrap' }}>
          {!closed && !assignedToMe && (
            <button className="btn btn-ghost btn-sm" onClick={assignToMe} disabled={saving}>
              <i className="fa-solid fa-hand" style={{ marginRight: 6 }} /> Assegna a me
            </button>
          )}
          {t.ticketStatus === TicketStatus.TODO && (
            <button className="btn btn-outline btn-sm" onClick={takeCharge} disabled={saving}>
              <i className="fa-solid fa-play" style={{ marginRight: 6 }} /> Prendi in carico
            </button>
          )}
          {!closed && (
            <>
              <button className="btn btn-ghost btn-sm btn-icon-danger" onClick={() => setRejectOpen(true)} disabled={saving}>
                <i className="fa-solid fa-ban" style={{ marginRight: 6 }} /> Annulla ticket
              </button>
              <button className="btn btn-primary btn-sm" onClick={complete} disabled={saving}>
                <i className="fa-solid fa-check" style={{ marginRight: 6 }} /> Completa
              </button>
            </>
          )}
          {closed && (
            <button className="btn btn-outline btn-sm" onClick={reopen} disabled={saving}>
              <i className="fa-solid fa-rotate-left" style={{ marginRight: 6 }} /> Riapri
            </button>
          )}
        </div>
      </div>

      {/* INTESTAZIONE */}
      <div className="card mb-24">
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '16px 20px', flexWrap: 'wrap' }}>
          <div className="avatar" style={{ width: 56, height: 56, fontSize: '1.4rem' }}>
            <i className="fa-solid fa-ticket" />
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div className="text-muted" style={{ fontSize: 13 }}>Ticket #{t.id}</div>
            <h2 style={{ margin: '2px 0 0' }}>{t.summary}</h2>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {urgency && <Badge cls={urgency.cls}>Urgenza {urgency.text.toLowerCase()}</Badge>}
            {status && <Badge cls={status.cls}>{status.text}</Badge>}
          </div>
        </div>
      </div>

      {/* INFORMAZIONI */}
      <div className="card mb-24">
        <div className="card-header"><span>Informazioni</span></div>
        <div className="grid-4" style={{ padding: '16px 20px' }}>
          {infoFields.map((field) => (
            <div key={field.label}>
              <div className="text-muted" style={{ fontSize: '0.8em', marginBottom: 2 }}>{field.label}</div>
              <div style={{ fontWeight: 500 }}>{field.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid-2 mb-24" style={{ alignItems: 'start' }}>
        {/* RICHIESTA DEL CLIENTE */}
        <div className="card">
          <div className="card-header">
            <span><i className="fa-solid fa-comment" /> Richiesta</span>
          </div>
          <div className="card-body">
            <strong>{t.summary}</strong>
            <p style={{ whiteSpace: 'pre-wrap', margin: '8px 0 0' }}>{t.description}</p>
          </div>
        </div>

        {/* GESTIONE */}
        <div className="card">
          <div className="card-header">
            <span><i className="fa-solid fa-screwdriver-wrench" /> Gestione</span>
            {dirty && <span className="text-muted" style={{ fontSize: 12 }}>Modifiche non salvate</span>}
          </div>
          <div className="card-body">
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="tck-assignee">Assegnato a</label>
                <select
                  id="tck-assignee"
                  className="form-control"
                  value={f.assignedUserId}
                  onChange={(e) => setForm({ ...f, assignedUserId: e.target.value })}
                >
                  <option value="">Non assegnato</option>
                  {assignable.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} {u.surname}{u.id === user?.id ? ' (tu)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="tck-urgency">Urgenza</label>
                <select
                  id="tck-urgency"
                  className="form-control"
                  value={f.ticketUrgency}
                  onChange={(e) => setForm({ ...f, ticketUrgency: Number(e.target.value) as TicketUrgency })}
                >
                  {[TicketUrgency.LOW, TicketUrgency.MEDIUM, TicketUrgency.HIGH, TicketUrgency.CRITICAL].map((u) => (
                    <option key={u} value={u}>{TICKET_URGENCY_INFO[u].text}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">
                  <input
                    type="checkbox"
                    checked={f.underContract}
                    onChange={(e) => setForm({ ...f, underContract: e.target.checked })}
                  />
                  {' '}Sotto contratto
                </label>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="tck-cost">Costo (€)</label>
                <input
                  id="tck-cost"
                  type="text"
                  inputMode="decimal"
                  className="form-control"
                  placeholder={f.underContract ? 'Incluso nel contratto' : '0,00'}
                  disabled={f.underContract}
                  value={f.underContract ? '' : f.ticketCostAmount}
                  onChange={(e) => setForm({ ...f, ticketCostAmount: normalizeDecimalInput(e.target.value) })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="tck-notes">Note interne</label>
              <textarea
                id="tck-notes"
                className="form-control"
                rows={4}
                maxLength={1000}
                placeholder="Appunti per chi lavora al ticket"
                value={f.notes}
                onChange={(e) => setForm({ ...f, notes: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="tck-resolving-notes">Note di risoluzione</label>
              <textarea
                id="tck-resolving-notes"
                className="form-control"
                rows={4}
                maxLength={1000}
                placeholder="Cosa è stato fatto per risolvere il problema"
                value={f.resolvingNotes}
                onChange={(e) => setForm({ ...f, resolvingNotes: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn btn-ghost" onClick={() => setForm(toForm(t))} disabled={!dirty || saving}>
                Annulla modifiche
              </button>
              <button className="btn btn-primary" onClick={() => save()} disabled={!dirty || saving}>
                {saving ? <span className="spinner" /> : 'Salva'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={rejectOpen}
        onClose={() => setRejectOpen(false)}
        onConfirm={reject}
        loading={saving}
        title="Annulla ticket"
        buttonText="Annulla ticket"
        message={`Vuoi annullare il ticket #${t.id}? Potrai riaprirlo in seguito. Le modifiche non salvate nella sezione Gestione verranno salvate insieme.`}
      />
    </div>
  )
}
