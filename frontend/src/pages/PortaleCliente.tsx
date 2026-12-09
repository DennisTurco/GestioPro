import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PortalAPI } from '../services/portal.api'
import { CONTRACT_STATUS_CLS, ItemType, PortalDashboard } from '../types'
import { formatDate } from '../utils/date'
import { useToast } from '../context/ToastContext'
import Badge from '../components/ui/Badge'
import EmptyState from '../components/ui/EmptyState'
import ConfirmModal from '../components/ui/ConfirmModal'

export default function PortaleCliente() {
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [data, setData] = useState<PortalDashboard | null>(null)
  const [requestContractOpen, setRequestContractOpen] = useState(false)

  const [loading, setLoading] = useState(true)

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

  async function handleSendContractRequest() {
    if (data === null) return;
    setRequestContractOpen(true)
    try {
        await PortalAPI.requestContract()
        showToast('Richiesta inoltrata con successo', 'success')
    } catch (err) {
        showToast(err instanceof Error ? err.message : 'Si è verificato un errore nell\'inoltro della richiesta. Riprovare più tardi', 'error')
    } finally {
        setRequestContractOpen(false)
    }
  }

  async function contractRequestModal() {
    setRequestContractOpen(true)
  }

  return (
    <div>
      {/* INTESTAZIONE */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 24, marginBottom: 24, flexWrap: 'wrap' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: 32 }}>{data.name} {data.surname}</h1>
          {data.companyName && <p className="page-subtitle">{data.companyName}</p>}
          <div className="page-actions" style={{ marginTop: 16 }}>
            <button className="btn btn-outline btn-sm" disabled title="In arrivo">
              <i className="fa-solid fa-ticket" /> Apertura ticket
            </button>
            <button className="btn btn-outline btn-sm" disabled title="In arrivo">
              <i className="fa-solid fa-calendar-plus" /> Prenota appuntamento
            </button>
            <button className="btn btn-outline btn-sm" onClick={contractRequestModal}>
              <i className="fa-solid fa-file-signature" /> {data.contract ? 'Rinnovo contratto' : 'Stipula contratto'}
            </button>
          </div>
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
          </div>
          <div className="card-body">
            <p className="text-muted" style={{ margin: 0 }}>In arrivo</p>
          </div>
        </div>
      </div>

      <div className="grid-2 mb-24">
        {/* TICKET APERTI (T-001) */}
        <div className="card">
          <div className="card-header">
            <span><i className="fa-solid fa-ticket" /> Ticket aperti</span>
          </div>
          <div className="card-body">
            <p className="text-muted" style={{ margin: 0 }}>In arrivo</p>
          </div>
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
          isOpen={requestContractOpen}
          onClose={() => setRequestContractOpen(false)}
          onConfirm={handleSendContractRequest}
          loading={loading}
          title={`Richiedi ${data.contract ? 'rinnovo contratto' : 'stipula contratto'}`}
          buttonText={`Invia richiesta di ${data.contract ? 'rinnovo contratto' : 'stipula contratto'}`}
          danger={false}
          message={requestContractOpen ? `Vuoi inviare la richiesta di ${data.contract ? 'rinnovo del contratto' : 'attivazione del contratto'}? Ti contatteremo per darti tutte le informazioni su costi e modalità. Inviare la richiesta non comporta alcun acquisto né impegno: puoi usarla anche solo per avere informazioni.` : ''}
        />
    </div>
  )
}