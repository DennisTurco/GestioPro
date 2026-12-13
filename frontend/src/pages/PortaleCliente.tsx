import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PortalAPI } from '../services/portal.api'
import {
  CONTRACT_STATUS_CLS,
  ItemType,
  PortalDashboard,
  PortalTicketRequest,
  TICKET_STATUS_INFO,
  TICKET_SUMMARY_GROUPS,
  TICKET_URGENCY_LABEL,
  TicketUrgency,
} from '../types'
import { formatDate } from '../utils/date'
import { formatDateTime } from '../utils/intervention'
import { useToast } from '../context/ToastContext'
import Badge from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import ConfirmModal from '../components/ui/ConfirmModal'
import Modal from '../components/ui/Modal'

const DESCRIPTION_MAX = 1000

const EMPTY_TICKET: PortalTicketRequest = {
  summary: '',
  description: '',
  ticketUrgency: TicketUrgency.MEDIUM,
}

export default function PortaleCliente() {
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [data, setData] = useState<PortalDashboard | null>(null)
  const [loading, setLoading] = useState(true)

  const [contractModalOpen, setContractModalOpen] = useState(false)
  const [sendingContract, setSendingContract] = useState(false)

  const [ticketModalOpen, setTicketModalOpen] = useState(false)
  const [ticketForm, setTicketForm] = useState<PortalTicketRequest>(EMPTY_TICKET)
  const [savingTicket, setSavingTicket] = useState(false)

  useEffect(() => {
    document.title = 'Area cliente | GestioPro'
    PortalAPI.dashboard()
      .then(setData)
      .catch((err: unknown) =>
        showToast(err instanceof Error ? err.message : 'Errore nel caricamento dei tuoi dati', 'error'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="text-center" style={{ padding: '64px 0' }}>
        <div className="spinner" />
      </div>
    )
  }

  if (!data) {
    return <EmptyState message="Nessun cliente collegato a questa utenza: contatta l'assistenza" />
  }

  const contractLabel = data.contract ? 'rinnovo contratto' : 'stipula contratto'

  async function handleSendContractRequest() {
    setSendingContract(true)
    try {
      await PortalAPI.requestContract()
      showToast('Richiesta inoltrata con successo', 'success')
      setContractModalOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Si è verificato un errore nell'inoltro della richiesta. Riprovare più tardi", 'error')
    } finally {
      setSendingContract(false)
    }
  }

  function openTicketModal() {
    setTicketForm(EMPTY_TICKET)
    setTicketModalOpen(true)
  }

  function closeTicketModal() {
    if (savingTicket) return
    setTicketModalOpen(false)
  }

  async function handleNewTicket() {
    if (!ticketForm.summary) {
      showToast('Scegli la categoria del problema', 'error')
      return
    }
    if (!ticketForm.description.trim()) {
      showToast('Descrivi il problema', 'error')
      return
    }

    setSavingTicket(true)
    try {
      const created = await PortalAPI.createTicket({ ...ticketForm, description: ticketForm.description.trim() })
      setData((d) => (d ? { ...d, openedTickets: [created, ...d.openedTickets] } : d))
      showToast('Ticket aperto: ti contatteremo al più presto', 'success')
      setTicketModalOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Errore nell'apertura del ticket. Riprovare più tardi", 'error')
    } finally {
      setSavingTicket(false)
    }
  }

  return (
    <div>
      {/* INTESTAZIONE */}
      <div className="mb-24">
        <h1 className="page-title" style={{ fontSize: 32 }}>{data.name} {data.surname}</h1>
        {data.companyName && <p className="page-subtitle">{data.companyName}</p>}
        <div className="page-actions" style={{ marginTop: 16, flexWrap: 'wrap' }}>
          <button className="btn btn-primary btn-sm" onClick={openTicketModal}>
            <i className="fa-solid fa-ticket" /> Apri un ticket
          </button>
          <button className="btn btn-outline btn-sm" disabled title="In arrivo">
            <i className="fa-solid fa-calendar-plus" /> Prenota appuntamento
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => setContractModalOpen(true)}>
            <i className="fa-solid fa-file-signature" /> {data.contract ? 'Rinnovo contratto' : 'Stipula contratto'}
          </button>
        </div>
      </div>

      <div className="grid-2 mb-24">
        {/* CONTRATTO */}
        <div className="card">
          <div className="card-header">
            <span><i className="fa-solid fa-file-contract" /> Contratto di assistenza</span>
            {data.contract && <Badge cls={CONTRACT_STATUS_CLS[data.contract.status] ?? 'badge-muted'}>{data.contract.status}</Badge>}
          </div>
          <div className="card-body">
            {data.contract ? (
              <>
                <strong>{data.contract.title}</strong>
                <p className="text-muted" style={{ margin: '4px 0 0' }}>
                  N. {data.contract.number} · scadenza {formatDate(data.contract.endDate)}
                </p>
              </>
            ) : (
              <p className="text-muted" style={{ margin: 0 }}>Non hai ancora un contratto di assistenza attivo</p>
            )}
          </div>
        </div>

        {/* ASSISTENZA IN CORSO (T-006) */}
        <div className="card">
          <div className="card-header">
            <span><i className="fa-solid fa-headset" /> Assistenza in corso</span>
            {data.interventionInProgress && <Badge cls="badge-warning">In corso</Badge>}
          </div>
          <div className="card-body">
            {data.interventionInProgress ? (
              <>
                <strong>{data.interventionInProgress.operatorFullName} è collegato al tuo dispositivo</strong>
                <p className="text-muted" style={{ margin: '4px 0 0' }}>
                  Intervento n. {data.interventionInProgress.id} · iniziato il {formatDateTime(data.interventionInProgress.startDate)}
                </p>
              </>
            ) : (
              <p className="text-muted" style={{ margin: 0 }}>Nessuna assistenza in corso</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid-2 mb-24">
        {/* TICKET APERTI (T-001) */}
        <div className="card">
          <div className="card-header">
            <span><i className="fa-solid fa-ticket" /> Ticket aperti</span>
            <button className="btn btn-ghost btn-sm" onClick={openTicketModal}>
              <i className="fa-solid fa-plus" /> Nuovo
            </button>
          </div>
          {data.openedTickets.length > 0 ? (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>N.</th>
                    <th>Categoria</th>
                    <th>Stato</th>
                  </tr>
                </thead>
                <tbody>
                  {data.openedTickets.map((t) => (
                    <tr key={t.id}>
                      <td className="text-muted">#{t.id}</td>
                      <td>{t.summary}</td>
                      <td>
                        {TICKET_STATUS_INFO[t.ticketStatus] && (
                          <Badge cls={TICKET_STATUS_INFO[t.ticketStatus].cls}>{TICKET_STATUS_INFO[t.ticketStatus].text}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="card-body">
              <p className="text-muted" style={{ margin: 0 }}>Nessun ticket aperto. Hai un problema? Apri un ticket e ti ricontatteremo.</p>
            </div>
          )}
        </div>

        {/* COLLEGAMENTI */}
        <div className="card">
          <div className="card-header">
            <span><i className="fa-solid fa-link" /> Collegamenti</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
            <button className="btn btn-ghost btn-sm" disabled><i className="fa-solid fa-clock-rotate-left" /> Storico ticket</button>
            <button className="btn btn-ghost btn-sm" disabled><i className="fa-solid fa-screwdriver-wrench" /> Storico assistenze</button>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/profilo')}><i className="fa-solid fa-key" /> Il mio profilo e password</button>
          </div>
        </div>
      </div>

      {/* PRODOTTI E SERVIZI CHE POTREBBERO INTERESSARE */}
      {data.suggestedProducts.length > 0 && (
        <div className="card">
          <div className="card-header">
            <span><i className="fa-solid fa-lightbulb" /> Prodotti e servizi che potrebbero interessarti</span>
          </div>
          <div className="card-body">
            <div className="grid-3">
              {data.suggestedProducts.map((p) => (
                <div key={p.id} style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <i className={p.itemType === ItemType.Service ? 'fa-solid fa-screwdriver-wrench' : 'fa-solid fa-box'} style={{ color: 'var(--color-primary)' }} />
                    <strong>{p.name}</strong>
                  </div>
                  <p className="text-muted" style={{ margin: 0, fontSize: 13 }}>
                    {p.description || (p.itemType === ItemType.Service ? 'Servizio' : 'Prodotto')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={contractModalOpen}
        onClose={() => setContractModalOpen(false)}
        onConfirm={handleSendContractRequest}
        loading={sendingContract}
        title={`Richiedi ${contractLabel}`}
        buttonText={`Invia richiesta di ${contractLabel}`}
        danger={false}
        message={`Vuoi inviare la richiesta di ${data.contract ? 'rinnovo del contratto' : 'attivazione del contratto'}? Ti contatteremo per darti tutte le informazioni su costi e modalità. Inviare la richiesta non comporta alcun acquisto né impegno: puoi usarla anche solo per avere informazioni.`}
      />

      <Modal
        isOpen={ticketModalOpen}
        onClose={closeTicketModal}
        title="Apri un ticket"
        icon="fa-solid fa-ticket"
        footer={
          <>
            <button className="btn btn-ghost" onClick={closeTicketModal} disabled={savingTicket}>
              Annulla
            </button>
            <button className="btn btn-primary" onClick={handleNewTicket} disabled={savingTicket}>
              {savingTicket ? <span className="spinner" /> : 'Invia ticket'}
            </button>
          </>
        }
      >
        <p className="text-muted" style={{ marginTop: 0 }}>
          Raccontaci il problema: lo prendiamo in carico e ti ricontattiamo al più presto.
        </p>
        <div className="form-group">
          <label className="form-label" htmlFor="tck-summary">
            Di cosa si tratta? <span className="required">*</span>
          </label>
          <select
            id="tck-summary"
            className="form-control"
            value={ticketForm.summary}
            onChange={(e) => setTicketForm((f) => ({ ...f, summary: e.target.value }))}
          >
            <option value="" disabled>Scegli la categoria del problema</option>
            {TICKET_SUMMARY_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="tck-description">
            Descrizione del problema <span className="required">*</span>
          </label>
          <textarea
            id="tck-description"
            className="form-control"
            rows={5}
            maxLength={DESCRIPTION_MAX}
            placeholder="Cosa succede, da quando, su quale dispositivo, eventuali messaggi di errore…"
            value={ticketForm.description}
            onChange={(e) => setTicketForm((f) => ({ ...f, description: e.target.value }))}
          />
          <div className="text-muted" style={{ fontSize: 12, textAlign: 'right', marginTop: 4 }}>
            {ticketForm.description.length}/{DESCRIPTION_MAX}
          </div>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="tck-urgency">Urgenza</label>
          <select
            id="tck-urgency"
            className="form-control"
            value={ticketForm.ticketUrgency}
            onChange={(e) => setTicketForm((f) => ({ ...f, ticketUrgency: Number(e.target.value) as TicketUrgency }))}
          >
            {[TicketUrgency.LOW, TicketUrgency.MEDIUM, TicketUrgency.HIGH, TicketUrgency.CRITICAL].map((u) => (
              <option key={u} value={u}>{TICKET_URGENCY_LABEL[u]}</option>
            ))}
          </select>
        </div>
      </Modal>
    </div>
  )
}
