import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ClientiAPI, QuotationAPI, ContractAPI, SettingsAPI, ProductAPI, LocationAPI, CustomerDocumentAPI } from '../services/api'
import { Contract, ContractRequest, Customer, CustomerRequest, CustomerDocument, Product, Quotation, QuotationRequest, Setting, UserCreateRequest, UserRole } from '../types'
import { QuotationStatus, ContractType, QUOTATION_STATUS_INFO, CUSTOMER_TYPE_LABEL, CONTRACT_TYPE_LABEL, CONTRACT_STATUS_CLS } from '../types'
import { fixPercentageValueIfOutOfBoundary, formatCurrency, getTotalAmount, normalizeDecimalInput } from '../utils/currency'
import { formatDate } from '../utils/date'
import { useToast } from '../context/ToastContext'
import Modal from '../components/ui/Modal'
import ConfirmModal from '../components/ui/ConfirmModal'
import Badge from '../components/ui/Badge'
import QuotationProductsPicker, { type QuotationProductFormItem } from '../components/quotations/QuotationProductsPicker'
import { getSettingValue } from '../utils/settings'
import TablePagination from '../components/ui/TablePagination'
import { TicketAPI } from '../services/ticket.api'
import { InterventionAPI } from '../services/intervention.api'
import { formatDateTime, formatDuration, interventionMinutes, isInterventionOpen } from '../utils/intervention'
import { hasActiveTextSelection } from '../utils/dom'
import { Intervention, Ticket, TicketStatus, TicketUrgency, TICKET_STATUS_INFO, TICKET_SUMMARY_GROUPS, TICKET_URGENCY_INFO } from '../types'
import { useAuth } from '../context/AuthContext'

type Tab = 'preventivi' | 'contratti' | 'ticket' | 'interventi' | 'documenti' | 'note'
type TicketFilter = 'all' | 'open' | 'closed'
type InterventionFilter = 'all' | 'open' | 'closed'

const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
type QuotationFilter = 'all' | QuotationStatus

export default function SchedaCliente() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [customer, setCustomer] = useState<Customer | null>(null)
  const [quotations, setQuotations] = useState<Quotation[]>([])
  const [contracts, setContracts] = useState<Contract[]>([])
  const [settings, setSettings] = useState<Setting[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('preventivi')
  const [quotationFilter, setQuotationFilter] = useState<QuotationFilter>('all')

  const [note, setNote] = useState('')
  const [noteInterne, setNoteInterne] = useState('')
  const [notesSaving, setNotesSaving] = useState(false)

  const [editModalOpen, setEditModalOpen] = useState(false)
  const [createUserModalOpen, setCreateUserModalOpen] = useState(false)
  const [editForm, setEditForm] = useState<Partial<CustomerRequest>>({})
  const [editSaving, setEditSaving] = useState(false)

  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [createLoading, setCreateLoading] = useState(false)

  const [quotationModalOpen, setQuotationModalOpen] = useState(false)
  const [editingQuotation, setEditingQuotation] = useState<Quotation | null>(null)
  const [quotationForm, setQuotationForm] = useState<Partial<QuotationRequest & { issueDate: string; validityDate: string; totalAmount: number }>>({})
  const [quotationFormItems, setQuotationFormItems] = useState<QuotationProductFormItem[]>([])
  const [quotationSaving, setQuotationSaving] = useState(false)

  const [deleteQuotationModalOpen, setDeleteQuotationModalOpen] = useState(false)
  const [deletingQuotationId, setDeletingQuotationId] = useState<number | null>(null)
  const [deleteQuotationLoading, setDeleteQuotationLoading] = useState(false)

  const [renewTarget, setRenewTarget] = useState<Contract | null>(null)
  const [renewing, setRenewing] = useState(false)

  const [contractEditTarget, setContractEditTarget] = useState<Contract | null>(null)
  const [contractEditOpen, setContractEditOpen] = useState(false)
  const [contractEditForm, setContractEditForm] = useState({ title: '', amount: '', vatPercentage: '', totalAmount: '', description: '', notes: '' })
  const [contractEditSaving, setContractEditSaving] = useState(false)

  const [contractCreateOpen, setContractCreateOpen] = useState(false)
  const [contractCreateForm, setContractCreateForm] = useState<Partial<ContractRequest>>({})
  const [contractCreateTotalAmount, setContractCreateTotalAmount] = useState(0)
  const [contractCreateSaving, setContractCreateSaving] = useState(false)
  const [contractNumberLoading, setContractNumberLoading] = useState(false)

  const [documents, setDocuments] = useState<CustomerDocument[]>([])
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>('all')
  const [ticketPage, setTicketPage] = useState(1)
  const [ticketModalOpen, setTicketModalOpen] = useState(false)
  const [ticketForm, setTicketForm] = useState({ summary: '', description: '', ticketUrgency: TicketUrgency.MEDIUM, assignToMe: true })
  const [ticketSaving, setTicketSaving] = useState(false)
  const [interventions, setInterventions] = useState<Intervention[]>([])
  const [interventionFilter, setInterventionFilter] = useState<InterventionFilter>('all')
  const [interventionPage, setInterventionPage] = useState(1)
  const { user } = useAuth()
  const [documentUploading, setDocumentUploading] = useState(false)
  const [deleteDocTarget, setDeleteDocTarget] = useState<CustomerDocument | null>(null)
  const [deletingDocument, setDeletingDocument] = useState(false)
  const documentInputRef = useRef<HTMLInputElement>(null)

  const [quotationPage, setQuotationPage] = useState(1)
  const [contractPage, setContractPage] = useState(1)
  const pageSize = 10

  useEffect(() => {
    if (!id) return
    const numId = Number(id)
    setLoading(true)
    Promise.all([ClientiAPI.getById(numId), QuotationAPI.getAll(), ContractAPI.getAll(), SettingsAPI.getAll(), ProductAPI.getAll(), CustomerDocumentAPI.getByCustomerId(numId), TicketAPI.getAllByCustomer(numId), InterventionAPI.getAllByCustomer(numId)])
      .then(([c, qs, cs, se, pr, docs, tks, ints]) => {
        const customerQuotations = qs.filter(q => q.customerId === numId)
        const quotationIds = new Set(customerQuotations.map(q => q.id))
        setCustomer(c)
        setQuotations(customerQuotations)
        setContracts(cs.filter(c => quotationIds.has(c.quotationId))) // TODO: we should expose a method getAllByCustomerId instead
        setSettings(se)
        setProducts(pr)
        setDocuments(docs)
        setTickets(tks)
        setInterventions(ints)
        setNote(c.notes ?? '')
        document.title = `${c.name} ${c.surname} | GestioPro`
      })
      .catch(() => showToast('Impossibile caricare i dati del cliente', 'error'))
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    setQuotationPage(1)
  }, [quotationFilter]);

  useEffect(() => {
    setContractPage(1)
  }, []);

  useEffect(() => {
    setTicketPage(1)
  }, [ticketFilter]);

  useEffect(() => {
    setInterventionPage(1)
  }, [interventionFilter]);

  function handleQuotationItemsChange(next: QuotationProductFormItem[]) {
    setQuotationFormItems(next)
    if (next.length === 0) return
    const total = next.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
    const amount = Number(total.toFixed(2))
    setQuotationForm(f => ({
      ...f,
      amount,
      totalAmount: getTotalAmount(amount, f.vatPercentage ?? 0, f.discountPercentage ?? 0),
    }))
  }

  function handleQuotationAmountChange(value: string) {
    value = normalizeDecimalInput(value)
    const amount = parseFloat(value) || 0
    setQuotationForm(f => ({
      ...f,
      amount,
      totalAmount: getTotalAmount(amount, f.vatPercentage ?? 0, f.discountPercentage ?? 0),
    }))
  }

  function handleQuotationVatChange(value: string) {
    value = normalizeDecimalInput(value)
    const vatPercentage = parseFloat(value) || 0
    setQuotationForm(f => ({
      ...f,
      vatPercentage,
      totalAmount: getTotalAmount(f.amount ?? 0, vatPercentage, f.discountPercentage ?? 0),
    }))
  }

  function handleQuotationVatBlur() {
    setQuotationForm(f => {
      const valNumber = Number((f.vatPercentage ?? 0).toFixed(2))
      const vatPercentage = parseFloat(fixPercentageValueIfOutOfBoundary(valNumber))
      return {
        ...f,
        vatPercentage,
        totalAmount: getTotalAmount(f.amount ?? 0, vatPercentage, f.discountPercentage ?? 0),
      }
    })
  }

  function handleQuotationDiscountChange(value: string) {
    value = normalizeDecimalInput(value)
    const discountPercentage = parseFloat(value) || 0
    setQuotationForm(f => ({
      ...f,
      discountPercentage,
      totalAmount: getTotalAmount(f.amount ?? 0, f.vatPercentage ?? 0, discountPercentage),
    }))
  }

  function handleQuotationDiscountBlur() {
    setQuotationForm(f => {
      const valNumber = Number((f.discountPercentage ?? 0).toFixed(2))
      const discountPercentage = parseFloat(fixPercentageValueIfOutOfBoundary(valNumber))
      return {
        ...f,
        discountPercentage,
        totalAmount: getTotalAmount(f.amount ?? 0, f.vatPercentage ?? 0, discountPercentage),
      }
    })
  }

  function openNewQuotation() {
    const vatDefault = getSettingValue(settings, "VatPercentage") ?? "22";
    const descDefault = getSettingValue(settings, "QuotationNotes") ?? "";

    QuotationAPI.getNextNumber()
      .then(num => {
        setEditingQuotation(null)
        setQuotationForm({
          number: num,
          quotationStatus: QuotationStatus.Draft,
          issueDate: new Date().toISOString().slice(0, 10),
          validityDate: '',
          amount: 0,
          vatPercentage: Number(vatDefault),
          discountPercentage: 0,
          totalAmount: 0,
          title: '',
          description: descDefault,
          notes: '',
          customerId: Number(id),
        })
        setQuotationFormItems([])
        setQuotationModalOpen(true)
      })
      .catch(() => showToast('Impossibile ottenere il prossimo numero preventivo', 'error'))
  }

  function openEditQuotation(q: Quotation) {
    setEditingQuotation(q)
    setQuotationForm({
      number: q.number,
      quotationStatus: q.quotationStatus,
      issueDate: q.issueDate?.slice(0, 10) ?? '',
      validityDate: q.validityDate?.slice(0, 10) ?? '',
      amount: q.amount,
      vatPercentage: q.vatPercentage,
      discountPercentage: q.discountPercentage,
      totalAmount: getTotalAmount(q.amount, q.vatPercentage, q.discountPercentage),
      title: q.title,
      description: q.description ?? '',
      notes: q.notes ?? '',
      customerId: q.customerId,
    })
    setQuotationFormItems(q.products.map(p => ({
      productId: p.productId,
      quantity: p.quantity,
      productName: p.productName,
      productCode: p.productCode,
      unitPrice: p.unitPrice,
    })))
    setQuotationModalOpen(true)
  }

  async function handleQuotationSave() {
    if (!customer) return
    setQuotationSaving(true)
    try {
      const payload: QuotationRequest = {
        customerId: customer.id,
        quotationStatus: quotationForm.quotationStatus ?? QuotationStatus.Draft,
        number: quotationForm.number ?? '',
        title: quotationForm.title ?? '',
        amount: quotationForm.amount ?? 0,
        vatPercentage: quotationForm.vatPercentage ?? 22,
        discountPercentage: quotationForm.discountPercentage ?? 0,
        description: quotationForm.description,
        notes: quotationForm.notes,
        issueDate: (quotationForm as { issueDate?: string }).issueDate || undefined,
        validityDate: (quotationForm as { validityDate?: string }).validityDate || undefined,
        products: quotationFormItems.map(i => ({ productId: i.productId, quantity: i.quantity, productName: i.productName, unitPrice: i.unitPrice })),
      }
      if (editingQuotation) {
        const updated = await QuotationAPI.update(editingQuotation.id, payload)
        setQuotations(prev => prev.map(q => q.id === editingQuotation.id ? updated : q))
        showToast('Preventivo aggiornato', 'success')
      } else {
        const created = await QuotationAPI.create(payload)
        setQuotations(prev => [...prev, created])
        showToast('Preventivo creato', 'success')
      }
      setQuotationModalOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Errore nel salvataggio', 'error')
    } finally {
      setQuotationSaving(false)
    }
  }

  async function handleDeleteQuotation() {
    if (deletingQuotationId === null) return
    setDeleteQuotationLoading(true)
    try {
      await QuotationAPI.delete(deletingQuotationId)
      setQuotations(prev => prev.filter(q => q.id !== deletingQuotationId))
      showToast('Preventivo eliminato', 'success')
      setDeleteQuotationModalOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Errore durante l'eliminazione", 'error')
    } finally {
      setDeleteQuotationLoading(false)
    }
  }

  function openEditCustomer() {
    if (!customer) return
    setEditForm({
      customerType: customer.customerType,
      name: customer.name,
      surname: customer.surname,
      email: customer.email,
      phone: customer.phone,
      companyName: customer.companyName ?? '',
      vatNumber: customer.vatNumber ?? '',
      taxCode: customer.taxCode ?? '',
      city: customer.city ?? '',
      province: customer.province ?? '',
      address: customer.address ?? '',
      notes: customer.notes ?? '',
      region: customer.region ?? '',
      country: customer.country ?? '',
      lon: customer.lon,
      lat: customer.lon
    })
    setEditModalOpen(true)
  }

  async function createUserModal() {
    if (!customer) return
    setCreateUserModalOpen(true)
  }

  async function handleEditSave() {
    if (!customer) return
    setEditSaving(true)
    try {
      const payload: CustomerRequest = {
        customerType: editForm.customerType ?? customer.customerType,
        name: editForm.name ?? '',
        surname: editForm.surname ?? '',
        email: editForm.email ?? '',
        phone: editForm.phone ?? '',
        companyName: editForm.companyName,
        vatNumber: editForm.vatNumber,
        taxCode: editForm.taxCode,
        city: editForm.city,
        province: editForm.province,
        address: editForm.address,
        notes: editForm.notes,
      }
      const updated = await ClientiAPI.update(customer.id, payload)
      setCustomer(updated)
      setNote(updated.notes ?? '')
      showToast('Cliente aggiornato', 'success')
      setEditModalOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Errore nel salvataggio', 'error')
    } finally {
      setEditSaving(false)
    }
  }

  async function handleCreateUser() {
    if (!customer) return
    setCreateLoading(true)
    try {
      const payload: CustomerRequest = {
        customerType: customer.customerType,
        name: customer.name,
        surname: customer.surname,
        email: customer.email,
        phone: customer.phone,
        companyName: customer.companyName,
        vatNumber: customer.vatNumber,
        taxCode: customer.taxCode,
        city: customer.city,
        province: customer.province,
        address: customer.address,
        notes: customer.notes,
      }
      const CustomerWithUser = await ClientiAPI.createUser(payload, customer.id)
      setCustomer(CustomerWithUser)
      showToast('Utenza del cliente creata', 'success')
      setCreateUserModalOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Errore durante la creazione dell\'utenza', 'error')
    } finally {
      setCreateLoading(false)
    }
  }

  async function handleDeleteCustomer() {
    if (!customer) return
    setDeleteLoading(true)
    try {
      await ClientiAPI.delete(customer.id)
      showToast('Cliente eliminato', 'success')
      navigate('/clienti')
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Errore durante l'eliminazione", 'error')
    } finally {
      setDeleteLoading(false)
    }
  }

  async function handleNotesSave() {
    if (!customer) return
    setNotesSaving(true)
    try {
      const payload: CustomerRequest = {
        customerType: customer.customerType,
        name: customer.name,
        surname: customer.surname,
        email: customer.email,
        phone: customer.phone,
        companyName: customer.companyName,
        vatNumber: customer.vatNumber,
        taxCode: customer.taxCode,
        city: customer.city,
        province: customer.province,
        address: customer.address,
        notes: note,
      }
      const updated = await ClientiAPI.update(customer.id, payload)
      setCustomer(updated)
      showToast('Note salvate', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Errore nel salvataggio', 'error')
    } finally {
      setNotesSaving(false)
    }
  }

  async function handleRenewal() {
    if (!renewTarget) return
    setRenewing(true)
    try {
      const renewed = await ContractAPI.renewal(renewTarget.id)
      setContracts(prev => prev.map(c => c.id === renewTarget.id ? renewed : c))
      showToast('Contratto rinnovato', 'success')
      setRenewTarget(null)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Errore nel rinnovo', 'error')
    } finally {
      setRenewing(false)
    }
  }

  async function handleDocumentUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !id) return

    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      showToast('Il file supera la dimensione massima consentita di 5 MB', 'warning')
      return
    }

    setDocumentUploading(true)
    try {
      const uploaded = await CustomerDocumentAPI.upload(Number(id), file)
      setDocuments(prev => [uploaded, ...prev])
      showToast('Documento caricato', 'success')
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Errore durante il caricamento del documento', 'error')
    } finally {
      setDocumentUploading(false)
    }
  }

  async function handleDocumentOpen(doc: CustomerDocument) {
    try {
      await CustomerDocumentAPI.open(doc.id)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Errore durante l'apertura del documento", 'error')
    }
  }

  async function handleDocumentDownload(doc: CustomerDocument) {
    try {
      await CustomerDocumentAPI.download(doc.id, doc.fileName)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Errore durante il download del documento', 'error')
    }
  }

  async function handleDocumentDelete() {
    if (!deleteDocTarget) return
    setDeletingDocument(true)
    try {
      await CustomerDocumentAPI.delete(deleteDocTarget.id)
      setDocuments(prev => prev.filter(d => d.id !== deleteDocTarget.id))
      showToast('Documento eliminato', 'success')
      setDeleteDocTarget(null)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Errore durante l'eliminazione del documento", 'error')
    } finally {
      setDeletingDocument(false)
    }
  }

  function openNewContract() {
    const vatDefault = getSettingValue(settings, "VatPercentage") ?? "22";

    setContractCreateForm({
      quotationId: 0,
      number: '',
      title: '',
      amount: 0,
      vatPercentage: Number(vatDefault),
      description: '',
      notes: '',
      contractType: ContractType.Semestral,
      startDate: new Date().toISOString().slice(0, 10)
    })
    setContractCreateTotalAmount(getTotalAmount(0, Number(vatDefault)))
    setContractCreateOpen(true)
  }

  function openEditContract(c: Contract) {
    setContractEditTarget(c)
    setContractEditForm({
      title: c.title,
      amount: String(c.amount),
      vatPercentage: String(c.vatPercentage),
      totalAmount: String(getTotalAmount(c.amount, c.vatPercentage)),
      description: c.description ?? '',
      notes: c.notes ?? '',
    })
    setContractEditOpen(true)
  }

  function handleContractEditAmountChange(value: string) {
    value = normalizeDecimalInput(value)
    setContractEditForm(f => ({
      ...f,
      amount: value,
      totalAmount: String(getTotalAmount(parseFloat(value) || 0, parseFloat(f.vatPercentage) || 0)),
    }))
  }

  function handleContractEditVatChange(value: string) {
    value = normalizeDecimalInput(value)
    setContractEditForm(f => ({
      ...f,
      vatPercentage: value,
      totalAmount: String(getTotalAmount(parseFloat(f.amount) || 0, parseFloat(value) || 0)),
    }))
  }

  function handleContractEditVatBlur() {
    setContractEditForm(f => {
      const valNumber = Number(Number(f.vatPercentage).toFixed(2))
      const vatPercentage = fixPercentageValueIfOutOfBoundary(valNumber)
      return {
        ...f,
        vatPercentage,
        totalAmount: String(getTotalAmount(parseFloat(f.amount) || 0, parseFloat(vatPercentage) || 0)),
      }
    })
  }

  function handleContractCreateAmountChange(value: string) {
    value = normalizeDecimalInput(value)
    const amount = parseFloat(value) || 0
    setContractCreateForm(f => ({ ...f, amount }))
    setContractCreateTotalAmount(getTotalAmount(amount, contractCreateForm.vatPercentage ?? 0))
  }

  function handleContractCreateVatChange(value: string) {
    value = normalizeDecimalInput(value)
    const vatPercentage = parseFloat(value) || 0
    setContractCreateForm(f => ({ ...f, vatPercentage }))
    setContractCreateTotalAmount(getTotalAmount(contractCreateForm.amount ?? 0, vatPercentage))
  }

  function handleContractCreateVatBlur() {
    const valNumber = Number((contractCreateForm.vatPercentage ?? 0).toFixed(2))
    const vatPercentage = parseFloat(fixPercentageValueIfOutOfBoundary(valNumber))
    setContractCreateForm(f => ({ ...f, vatPercentage }))
    setContractCreateTotalAmount(getTotalAmount(contractCreateForm.amount ?? 0, vatPercentage))
  }

  async function handleContractSave() {
    if (!contractEditTarget) return
    setContractEditSaving(true)
    try {
      const payload: ContractRequest = {
        quotationId: contractEditTarget.quotationId,
        contractType: contractEditTarget.contractType,
        number: contractEditTarget.number,
        title: contractEditForm.title.trim(),
        amount: Number(contractEditForm.amount),
        vatPercentage: Number(contractEditForm.vatPercentage),
        startDate: contractEditTarget.startDate,
        description: contractEditForm.description || undefined,
        notes: contractEditForm.notes || undefined,
      }
      const updated = await ContractAPI.update(contractEditTarget.id, payload)
      setContracts(prev => prev.map(c => c.id === contractEditTarget.id ? updated : c))
      showToast('Contratto aggiornato', 'success')
      setContractEditOpen(false)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Errore nel salvataggio', 'error')
    } finally {
      setContractEditSaving(false)
    }
  }

  async function handleContractQuotationChange(quotationId: number) {
    setContractCreateForm(f => ({ ...f, quotationId }))
    if (!quotationId) return
    const q = quotations.find(q => q.id === quotationId)
    if (q) setContractCreateForm(f => ({ ...f, title: f.title || q.title, amount: f.amount || q.amount, description: f.description || (q.description ?? '') }))
    setContractNumberLoading(true)
    try {
      const num = await ContractAPI.getNextNumber(quotationId, q?.number ?? '')
      setContractCreateForm(f => ({ ...f, number: num }))
    } catch {
      showToast('Numero non generato automaticamente, inseriscilo a mano', 'warning')
    } finally {
      setContractNumberLoading(false)
    }
  }

  async function handleContractCreate() {
    if (!contractCreateForm.quotationId) { showToast('Seleziona il preventivo', 'warning'); return }
    if (!contractCreateForm.number?.trim() || !contractCreateForm.title?.trim()) { showToast('Numero e titolo obbligatori', 'warning'); return }
    if (!contractCreateForm.amount || contractCreateForm.amount <= 0) { showToast('Importo non valido', 'warning'); return }
    setContractCreateSaving(true)
    try {
      await ContractAPI.create({
        quotationId: contractCreateForm.quotationId,
        contractType: contractCreateForm.contractType ?? ContractType.Semestral,
        number: contractCreateForm.number.trim(),
        title: contractCreateForm.title.trim(),
        amount: contractCreateForm.amount,
        vatPercentage: contractCreateForm.vatPercentage ?? 22,
        startDate: contractCreateForm.startDate ?? new Date().toISOString().slice(0, 10),
        description: contractCreateForm.description || undefined,
        notes: contractCreateForm.notes || undefined,
      })
      const cs = await ContractAPI.getAll()
      const quotationIds = new Set(quotations.map(q => q.id))
      setContracts(cs.filter(c => quotationIds.has(c.quotationId)))
      showToast('Contratto creato', 'success')
      setContractCreateOpen(false)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Errore nel salvataggio', 'error')
    } finally {
      setContractCreateSaving(false)
    }
  }

  const cityLookupTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

    useEffect(() => {
      return () => {
        if (cityLookupTimeout.current) clearTimeout(cityLookupTimeout.current)
      }
    }, [])

  function handleCityChange(value: string) {
      setEditForm((f => ({ ...f, city: value})))

      if (cityLookupTimeout.current) clearTimeout(cityLookupTimeout.current)

      const city = value.trim()
      if (city.length < 2) return

      cityLookupTimeout.current = setTimeout(async () => {
        try {
          const result = await LocationAPI.lookupCity(city)
          if (result == null) return;
          setEditForm(prev => prev.city?.trim() !== city ? prev : {
            ...prev,
            province: result.province ?? prev.province,
            region: result.region ?? prev.region,
            lat: result.lat ?? prev.lat,
            lon: result.lon ?? prev.lon,
          })
        } catch {
          // città non trovata: l'utente continua a compilare i campi manualmente
        }
      }, 500)
    }

  const acceptedQuotations = quotations.filter(q => q.quotationStatus === QuotationStatus.Accepted)

  const filteredQuotations = quotationFilter === 'all'
    ? quotations
    : quotations.filter(q => q.quotationStatus === quotationFilter)

  if (loading) {
    return (
      <div className="text-center" style={{ padding: '64px 0' }}>
        <div className="spinner" />
      </div>
    )
  }

  if (!customer) {
    return (
      <div className="text-center" style={{ padding: '64px 0' }}>
        <p className="text-muted">Cliente non trovato</p>
      </div>
    )
  }

  const initials = `${customer.name?.[0] ?? ''}${customer.surname?.[0] ?? ''}`.toUpperCase()

  const infoFields: { label: string; value: string | undefined }[] = [
    { label: 'Tipo cliente', value: CUSTOMER_TYPE_LABEL[customer.customerType] },
    { label: 'Nome', value: customer.name },
    { label: 'Cognome', value: customer.surname },
    { label: 'Email', value: customer.email },
    { label: 'Telefono', value: customer.phone },
    { label: 'Telefono fisso', value: customer.landline },
    { label: 'Azienda', value: customer.companyName },
    { label: 'P. IVA', value: customer.vatNumber },
    { label: 'Codice fiscale', value: customer.taxCode },
    { label: 'Indirizzo', value: customer.address },
    { label: 'Città', value: customer.city },
    { label: 'Provincia', value: customer.province },
    { label: 'Regione', value: customer.region },
    { label: 'Paese', value: customer.country },
    { label: 'Latitudine', value: String(customer.lat) },
    { label: 'Longitudine', value: String(customer.lon) },
    { label: 'Inserito il', value: formatDate(customer.insertDate) },
    { label: 'Ultimo aggiornamento', value: formatDate(customer.lastUpdateDate) },
  ]

  const filterOptions: { label: string; value: QuotationFilter }[] = [
    { label: 'Tutti', value: 'all' },
    { label: QUOTATION_STATUS_INFO[QuotationStatus.Draft].text, value: QuotationStatus.Draft },
    { label: QUOTATION_STATUS_INFO[QuotationStatus.Sent].text, value: QuotationStatus.Sent },
    { label: QUOTATION_STATUS_INFO[QuotationStatus.Accepted].text, value: QuotationStatus.Accepted },
    { label: QUOTATION_STATUS_INFO[QuotationStatus.Rejected].text, value: QuotationStatus.Rejected },
    { label: QUOTATION_STATUS_INFO[QuotationStatus.Expired].text, value: QuotationStatus.Expired },
  ]

  const totalQuotationPages = Math.max(1, Math.ceil(filteredQuotations.length / pageSize));
  const currentQuotationPage = Math.min(quotationPage, totalQuotationPages);
  const paginatedQuotation = filteredQuotations.slice(
    (currentQuotationPage - 1) * pageSize,
    currentQuotationPage * pageSize,
  );

  const totalContractPages = Math.max(1, Math.ceil(contracts.length / pageSize));
  const currentContractPage = Math.min(contractPage, totalContractPages);
  const paginatedContract = contracts.slice(
    (currentContractPage - 1) * pageSize,
    currentContractPage * pageSize,
  );

  function openNewTicket() {
    setTicketForm({ summary: '', description: '', ticketUrgency: TicketUrgency.MEDIUM, assignToMe: true })
    setTicketModalOpen(true)
  }

  async function handleNewTicket() {
    if (!customer || !user) return
    if (!ticketForm.summary) {
      showToast('Scegli la categoria del problema', 'warning')
      return
    }
    if (!ticketForm.description.trim()) {
      showToast('La descrizione è obbligatoria', 'warning')
      return
    }
    setTicketSaving(true)
    try {
      const now = new Date().toISOString()
      // requesting user and "under contract" are decided by the server (token and active contract)
      const created = await TicketAPI.create({
        customerId: customer.id,
        requestingUserId: user.id,
        assignedUserId: ticketForm.assignToMe ? user.id : null,
        summary: ticketForm.summary,
        description: ticketForm.description.trim(),
        notes: null,
        resolvingNotes: null,
        ticketStatus: TicketStatus.TODO,
        ticketUrgency: ticketForm.ticketUrgency,
        createdDate: now,
        resolutionDate: null,
        lastUpdateDate: now,
        ticketCostAmount: null,
        underContract: false,
      })
      setTickets(prev => [created, ...prev])
      setTicketFilter('all')
      setTicketPage(1)
      setTicketModalOpen(false)
      showToast(`Ticket #${created.id} creato`, 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Errore durante la creazione del ticket', 'error')
    } finally {
      setTicketSaving(false)
    }
  }

  const isTicketOpen = (t: Ticket) => t.ticketStatus === TicketStatus.TODO || t.ticketStatus === TicketStatus.INPROGRESS
  const filteredTickets = tickets.filter(t =>
    ticketFilter === 'all' || (ticketFilter === 'open' ? isTicketOpen(t) : !isTicketOpen(t)))
  const ticketFilterOptions: { label: string; value: TicketFilter }[] = [
    { label: 'Tutti', value: 'all' },
    { label: 'Aperti', value: 'open' },
    { label: 'Chiusi', value: 'closed' },
  ]

  const totalTicketPages = Math.max(1, Math.ceil(filteredTickets.length / pageSize));
  const currentTicketPage = Math.min(ticketPage, totalTicketPages);
  const paginatedTicket = filteredTickets.slice(
    (currentTicketPage - 1) * pageSize,
    currentTicketPage * pageSize,
  );

  const filteredInterventions = interventions.filter(i =>
    interventionFilter === 'all' || (interventionFilter === 'open' ? isInterventionOpen(i) : !isInterventionOpen(i)))
  const interventionFilterOptions: { label: string; value: InterventionFilter }[] = [
    { label: 'Tutti', value: 'all' },
    { label: 'In corso', value: 'open' },
    { label: 'Conclusi', value: 'closed' },
  ]

  const totalInterventionPages = Math.max(1, Math.ceil(filteredInterventions.length / pageSize));
  const currentInterventionPage = Math.min(interventionPage, totalInterventionPages);
  const paginatedIntervention = filteredInterventions.slice(
    (currentInterventionPage - 1) * pageSize,
    currentInterventionPage * pageSize,
  );

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <button className="btn btn-ghost" onClick={() => navigate('/clienti')}>
          <i className="fa-solid fa-arrow-left" style={{ marginRight: 6 }} />
          Clienti
        </button>
        <div className="row-actions">
          <button className="btn btn-ghost btn-sm btn-icon-primary" disabled={customer.userId !== null} onClick={createUserModal}>
            <i className="fa-solid fa-user-plus" style={{ marginRight: 6 }} />
            Crea L'utenza
          </button>
          <button className="btn btn-ghost btn-sm" onClick={openEditCustomer}>
            <i className="fa-solid fa-pen" style={{ marginRight: 6 }} />
            Modifica
          </button>
          <button className="btn btn-ghost btn-sm btn-icon-danger" onClick={() => setDeleteModalOpen(true)}>
            <i className="fa-solid fa-trash" style={{ marginRight: 6 }} />
            Elimina
          </button>
        </div>
      </div>

      <div className="card mb-24">
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '16px 20px' }}>
          <div className="avatar" style={{ width: 56, height: 56, fontSize: '1.4rem' }}>{initials}</div>
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: '0 0 8px' }}>{customer.name} {customer.surname}</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {customer.email && (
                <span className="text-muted" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <a href={"mailto:" + customer.email}>
                        <i className="fa-solid fa-envelope" />
                        {customer.email}
                    </a>
                </span>
              )}
              {customer.phone && (
                <span className="text-muted" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <a href={"tel:" + customer.phone}>
                        <i className="fa-solid fa-phone" />
                        {customer.phone}
                    </a>
                </span>
              )}
              {customer.city && (
                <span className="text-muted" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <i className="fa-solid fa-location-dot" />
                  {customer.city}
                </span>
              )}
              {customer.companyName && (
                <span className="text-muted" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <i className="fa-solid fa-building" />
                  {customer.companyName}
                </span>
              )}
            </div>
          </div>
          <Badge cls="badge-info">{CUSTOMER_TYPE_LABEL[customer.customerType]}</Badge>
        </div>
      </div>

      <div className="card mb-24">
        <div className="card-header"><span>Informazioni</span></div>
        <div className="grid-4" style={{ padding: '16px 20px' }}>
          {infoFields.filter(f => f.value).map(f => (
            <div key={f.label}>
              <div className="text-muted" style={{ fontSize: '0.8em', marginBottom: 2 }}>{f.label}</div>
              <div style={{ fontWeight: 500 }}>{f.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', borderBottom: '1px solid var(--color-border)' }}>
          <button
            className="btn btn-ghost"
            style={{
              borderRadius: 0,
              borderBottom: activeTab === 'preventivi' ? '2px solid var(--accent)' : '2px solid transparent',
            }}
            onClick={() => setActiveTab('preventivi')}
          >
            <i className="fa-solid fa-file-invoice" style={{ marginRight: 6 }} />
            Preventivi ({quotations.length})
          </button>
          <button
            className="btn btn-ghost"
            style={{
              borderRadius: 0,
              borderBottom: activeTab === 'contratti' ? '2px solid var(--accent)' : '2px solid transparent',
            }}
            onClick={() => setActiveTab('contratti')}
          >
            <i className="fa-solid fa-file-contract" style={{ marginRight: 6 }} />
            Contratti ({contracts.length})
          </button>
          <button
            className="btn btn-ghost"
            style={{
              borderRadius: 0,
              borderBottom: activeTab === 'ticket' ? '2px solid var(--accent)' : '2px solid transparent',
            }}
            onClick={() => setActiveTab('ticket')}
          >
            <i className="fa-solid fa-ticket" style={{ marginRight: 6 }} />
            Ticket ({tickets.length})
          </button>
          <button
            className="btn btn-ghost"
            style={{
              borderRadius: 0,
              borderBottom: activeTab === 'interventi' ? '2px solid var(--accent)' : '2px solid transparent',
            }}
            onClick={() => setActiveTab('interventi')}
          >
            <i className="fa-solid fa-headset" style={{ marginRight: 6 }} />
            Interventi ({interventions.length})
          </button>
          <button
            className="btn btn-ghost"
            style={{
              borderRadius: 0,
              borderBottom: activeTab === 'documenti' ? '2px solid var(--accent)' : '2px solid transparent',
            }}
            onClick={() => setActiveTab('documenti')}
          >
            <i className="fa-solid fa-paperclip" style={{ marginRight: 6 }} />
            Documenti ({documents.length})
          </button>
          <button
            className="btn btn-ghost"
            style={{
              borderRadius: 0,
              borderBottom: activeTab === 'note' ? '2px solid var(--accent)' : '2px solid transparent',
            }}
            onClick={() => setActiveTab('note')}
          >
            <i className="fa-solid fa-note-sticky" style={{ marginRight: 6 }} />
            Note
          </button>
        </div>

        {activeTab === 'preventivi' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 12px', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {filterOptions.map(f => (
                  <button
                    key={String(f.value)}
                    className={`btn btn-sm ${quotationFilter === f.value ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setQuotationFilter(f.value)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button className="btn btn-primary btn-sm" onClick={openNewQuotation}>
                <i className="fa-solid fa-plus" style={{ marginRight: 6 }} />
                Nuovo Preventivo
              </button>
            </div>
            <div className="table-card">
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>N&#176;</th>
                    <th>Titolo</th>
                    <th className="col-num">Importo</th>
                    <th>Stato</th>
                    <th className="col-actions">Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedQuotation.length === 0 ? (
                    <tr className="table-empty-row">
                      <td colSpan={5}>
                        Nessun preventivo trovato
                      </td>
                    </tr>
                  ) : paginatedQuotation.map(q => {
                    const si = QUOTATION_STATUS_INFO[q.quotationStatus]
                    return (
                      <tr key={q.id}>
                        <td><code className="cell-code">{q.number}</code></td>
                        <td>{q.title}</td>
                        <td className="col-num">{formatCurrency(q.amount)}</td>
                        <td><Badge cls={si.cls}>{si.text}</Badge></td>
                        <td className="col-actions">
                          <div className="row-actions">
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              title="Modifica"
                              onClick={() => openEditQuotation(q)}
                            >
                              <i className="fa-solid fa-pen" />
                            </button>
                            <button
                              className="btn btn-ghost btn-sm btn-icon btn-icon-danger"
                              title="Elimina"
                              onClick={() => { setDeletingQuotationId(q.id); setDeleteQuotationModalOpen(true) }}
                            >
                              <i className="fa-solid fa-trash" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <TablePagination page={currentQuotationPage} totalPages={totalQuotationPages} totalItems={filteredQuotations.length} pageSize={pageSize} itemLabel="preventivi" onPageChange={setQuotationPage} />
            </div>
          </div>
        )}

        {activeTab === 'contratti' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 20px 12px' }}>
              <button className="btn btn-primary btn-sm" onClick={openNewContract}>
                <i className="fa-solid fa-plus" style={{ marginRight: 6 }} />
                Nuovo contratto
              </button>
            </div>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>N&#176;</th>
                    <th>Titolo</th>
                    <th>Tipo</th>
                    <th>Stato</th>
                    <th className="col-num">Importo</th>
                    <th>Inizio</th>
                    <th>Fine</th>
                    <th className="col-actions">Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedContract.length === 0 ? (
                    <tr className="table-empty-row">
                      <td colSpan={8}>
                        Nessun contratto trovato
                      </td>
                    </tr>
                  ) : paginatedContract.map(c => (
                    <tr key={c.id}>
                      <td><code className="cell-code">{c.number}</code></td>
                      <td><strong>{c.title}</strong></td>
                      <td>{CONTRACT_TYPE_LABEL[c.contractType] ?? '—'}</td>
                      <td>
                        <Badge cls={CONTRACT_STATUS_CLS[c.status] ?? 'badge-muted'}>{c.status}</Badge>
                      </td>
                      <td className="col-num">{formatCurrency(c.amount)}</td>
                      <td>{formatDate(c.startDate)}</td>
                      <td>{c.endDate ? formatDate(c.endDate) : <span className="text-muted">—</span>}</td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-sm btn-icon" title="Rinnova" onClick={() => setRenewTarget(c)}>
                            <i className="fa-solid fa-rotate-right" />
                          </button>
                          <button className="btn btn-ghost btn-sm btn-icon" title="Modifica" onClick={() => openEditContract(c)}>
                            <i className="fa-solid fa-pen" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination page={currentContractPage} totalPages={totalContractPages} totalItems={contracts.length} pageSize={pageSize} itemLabel="contratti" onPageChange={setContractPage} />
          </div>
        )}

        {activeTab === 'ticket' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 12px', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {ticketFilterOptions.map(f => (
                  <button
                    key={f.value}
                    className={`btn btn-sm ${ticketFilter === f.value ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setTicketFilter(f.value)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button className="btn btn-primary btn-sm" onClick={openNewTicket}>
                <i className="fa-solid fa-plus" style={{ marginRight: 6 }} />
                Nuovo ticket
              </button>
            </div>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>N&#176;</th>
                    <th>Categoria</th>
                    <th>Urgenza</th>
                    <th>Stato</th>
                    <th>Aperto da</th>
                    <th>Assegnato a</th>
                    <th className="col-center">Sotto contratto</th>
                    <th className="col-num">Costo</th>
                    <th>Apertura</th>
                    <th>Chiusura</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedTicket.length === 0 ? (
                    <tr className="table-empty-row">
                      <td colSpan={10}>
                        Nessun ticket trovato
                      </td>
                    </tr>
                  ) : paginatedTicket.map(t => (
                    <tr key={t.id} className="row-clickable" onClick={() => { if (!hasActiveTextSelection()) navigate(`/ticket/${t.id}`) }}>
                      <td><code className="cell-code">#{t.id}</code></td>
                      <td title={t.description}><strong>{t.summary}</strong></td>
                      <td>
                        {TICKET_URGENCY_INFO[t.ticketUrgency] && (
                          <Badge cls={TICKET_URGENCY_INFO[t.ticketUrgency].cls}>{TICKET_URGENCY_INFO[t.ticketUrgency].text}</Badge>
                        )}
                      </td>
                      <td>
                        {TICKET_STATUS_INFO[t.ticketStatus] && (
                          <Badge cls={TICKET_STATUS_INFO[t.ticketStatus].cls}>{TICKET_STATUS_INFO[t.ticketStatus].text}</Badge>
                        )}
                      </td>
                      <td>{t.requestingUserName}</td>
                      <td>{t.assignedUserName ?? <span className="text-muted">Non assegnato</span>}</td>
                      <td className="col-center">
                        <i className={t.underContract ? 'fa-solid fa-circle-check icon-yes' : 'fa-solid fa-circle-xmark icon-no'} />
                      </td>
                      <td className="col-num">{t.ticketCostAmount != null ? formatCurrency(t.ticketCostAmount) : <span className="text-muted">—</span>}</td>
                      <td>{formatDate(t.createdDate)}</td>
                      <td>{t.resolutionDate ? formatDate(t.resolutionDate) : <span className="text-muted">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination page={currentTicketPage} totalPages={totalTicketPages} totalItems={filteredTickets.length} pageSize={pageSize} itemLabel="ticket" onPageChange={setTicketPage} />
          </div>
        )}

        {activeTab === 'interventi' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 12px', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {interventionFilterOptions.map(f => (
                  <button
                    key={f.value}
                    className={`btn btn-sm ${interventionFilter === f.value ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setInterventionFilter(f.value)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>N&#176;</th>
                    <th>Ticket</th>
                    <th>Operatore</th>
                    <th>Stato</th>
                    <th>Inizio</th>
                    <th>Fine</th>
                    <th>Durata</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedIntervention.length === 0 ? (
                    <tr className="table-empty-row">
                      <td colSpan={8}>
                        Nessun intervento trovato
                      </td>
                    </tr>
                  ) : paginatedIntervention.map(i => (
                    <tr
                      key={i.id}
                      className={i.ticketId !== null ? 'row-clickable' : undefined}
                      title={i.ticketId !== null ? 'Apri il ticket collegato' : undefined}
                      onClick={() => { if (i.ticketId !== null && !hasActiveTextSelection()) navigate(`/ticket/${i.ticketId}`) }}
                    >
                      <td><code className="cell-code">#{i.id}</code></td>
                      <td>
                        {i.ticketId !== null
                          ? <><span className="text-muted">#{i.ticketId}</span> <strong>{i.ticketSummary}</strong></>
                          : <span className="text-muted">—</span>}
                      </td>
                      <td>{i.assignedUserName}</td>
                      <td>
                        {isInterventionOpen(i)
                          ? <Badge cls="badge-warning">In corso</Badge>
                          : <Badge cls="badge-success">Concluso</Badge>}
                      </td>
                      <td>{formatDateTime(i.startDate)}</td>
                      <td>{i.endDate ? formatDateTime(i.endDate) : <span className="text-muted">—</span>}</td>
                      <td>
                        {isInterventionOpen(i)
                          ? <span className="text-muted">{formatDuration(interventionMinutes(i))}</span>
                          : formatDuration(interventionMinutes(i))}
                      </td>
                      <td title={i.notes ?? undefined} style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {i.notes || <span className="text-muted">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination page={currentInterventionPage} totalPages={totalInterventionPages} totalItems={filteredInterventions.length} pageSize={pageSize} itemLabel="interventi" onPageChange={setInterventionPage} />
          </div>
        )}

        {activeTab === 'documenti' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 20px 12px' }}>
              <input
                type="file"
                ref={documentInputRef}
                style={{ display: 'none' }}
                onChange={handleDocumentUpload}
              />
              <button
                className="btn btn-primary btn-sm"
                onClick={() => documentInputRef.current?.click()}
                disabled={documentUploading}
              >
                {documentUploading
                  ? <span className="spinner" />
                  : <><i className="fa-solid fa-upload" style={{ marginRight: 6 }} />Carica documento</>
                }
              </button>
            </div>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nome file</th>
                    <th>Tipo</th>
                    <th>Dimensione</th>
                    <th>Data caricamento</th>
                    <th className="col-actions">Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.length === 0 ? (
                    <tr className="table-empty-row">
                      <td colSpan={5}>
                        Nessun documento caricato
                      </td>
                    </tr>
                  ) : documents.map(doc => (
                    <tr key={doc.id}>
                      <td className="font-medium">{doc.fileName}</td>
                      <td>{doc.contentType}</td>
                      <td>{formatFileSize(doc.sizeBytes)}</td>
                      <td>{formatDate(doc.uploadDate)}</td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-sm btn-icon" title="Apri" onClick={() => handleDocumentOpen(doc)}>
                            <i className="fa-solid fa-eye" />
                          </button>
                          <button className="btn btn-ghost btn-sm btn-icon" title="Scarica" onClick={() => handleDocumentDownload(doc)}>
                            <i className="fa-solid fa-download" />
                          </button>
                          <button className="btn btn-ghost btn-sm btn-icon btn-icon-danger" title="Elimina" onClick={() => setDeleteDocTarget(doc)}>
                            <i className="fa-solid fa-trash" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'note' && (
          <div style={{ padding: '16px 20px' }}>
            <div className="form-group">
              <label className="form-label">Note</label>
              <textarea
                className="form-control"
                rows={5}
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Note sul cliente..."
              />
            </div>
            <div className="form-group">
              <label className="form-label">Note interne</label>
              <textarea
                className="form-control"
                rows={5}
                value={noteInterne}
                onChange={e => setNoteInterne(e.target.value)}
                placeholder="Note interne (solo uso interno)..."
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={handleNotesSave} disabled={notesSaving}>
                {notesSaving
                  ? <span className="spinner" />
                  : <><i className="fa-solid fa-floppy-disk" style={{ marginRight: 6 }} />Salva Note</>
                }
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={quotationModalOpen}
        onClose={() => setQuotationModalOpen(false)}
        title={editingQuotation ? 'Modifica Preventivo' : 'Nuovo Preventivo'}
        icon="fa-solid fa-file-contract"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setQuotationModalOpen(false)} disabled={quotationSaving}>Annulla</button>
            <button className="btn btn-primary" onClick={handleQuotationSave} disabled={quotationSaving}>
              {quotationSaving ? <span className="spinner" /> : 'Salva'}
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="form-group">
            <label className="form-label">N&#176; Preventivo</label>
            <input
              type="text"
              className="form-control"
              value={quotationForm.number ?? ''}
              onChange={e => setQuotationForm(f => ({ ...f, number: e.target.value }))}
              disabled={true}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Stato</label>
            <select
              className="form-control"
              value={quotationForm.quotationStatus ?? QuotationStatus.Draft}
              onChange={e => setQuotationForm(f => ({ ...f, quotationStatus: Number(e.target.value) as QuotationStatus }))}
            >
              {(Object.entries(QUOTATION_STATUS_INFO) as [string, { text: string; cls: string }][]).map(([k, v]) => (
                <option key={k} value={k}>{v.text}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Titolo</label>
            <input
              type="text"
              className="form-control"
              value={quotationForm.title ?? ''}
              onChange={e => setQuotationForm(f => ({ ...f, title: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Data emissione</label>
            <input
              type="date"
              className="form-control"
              value={(quotationForm as { issueDate?: string }).issueDate ?? ''}
              onChange={e => setQuotationForm(f => ({ ...f, issueDate: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Data scadenza</label>
            <input
              type="date"
              className="form-control"
              value={(quotationForm as { validityDate?: string }).validityDate ?? ''}
              onChange={e => setQuotationForm(f => ({ ...f, validityDate: e.target.value }))}
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Prodotti associati</label>
            <QuotationProductsPicker
              items={quotationFormItems}
              onChange={handleQuotationItemsChange}
              availableProducts={products}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Importo (€)</label>
            <input
              type="text"
              inputMode="decimal"
              className="form-control"
              value={quotationForm.amount ?? 0}
              disabled={quotationFormItems.length > 0}
              title={quotationFormItems.length > 0 ? 'Calcolato automaticamente dai prodotti associati' : undefined}
              onChange={e => handleQuotationAmountChange(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">IVA (%)</label>
            <input
              type="text"
              inputMode="decimal"
              className="form-control"
              value={quotationForm.vatPercentage ?? 22}
              onChange={e => handleQuotationVatChange(e.target.value)}
              onBlur={handleQuotationVatBlur}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Sconto (%)</label>
            <input
              type="text"
              inputMode="decimal"
              className="form-control"
              value={quotationForm.discountPercentage ?? 0}
              onChange={e => handleQuotationDiscountChange(e.target.value)}
              onBlur={handleQuotationDiscountBlur}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Importo Finale (€)</label>
            <input
              type="number"
              className="form-control"
              value={quotationForm.totalAmount ?? 0}
              disabled={true}
              title="Applicati lo sconto e l'IVA"
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Descrizione</label>
            <textarea
              className="form-control"
              rows={3}
              value={quotationForm.description ?? ''}
              onChange={e => setQuotationForm(f => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Note</label>
            <textarea
              className="form-control"
              rows={3}
              value={quotationForm.notes ?? ''}
              onChange={e => setQuotationForm(f => ({ ...f, notes: e.target.value }))}
            />
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={deleteQuotationModalOpen}
        onClose={() => setDeleteQuotationModalOpen(false)}
        onConfirm={handleDeleteQuotation}
        message="Sei sicuro di voler eliminare questo preventivo?"
        loading={deleteQuotationLoading}
      />

      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Modifica Cliente"
        icon="fa-solid fa-user-pen"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setEditModalOpen(false)} disabled={editSaving}>Annulla</button>
            <button className="btn btn-primary" onClick={handleEditSave} disabled={editSaving}>
              {editSaving ? <span className="spinner" /> : 'Salva'}
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="form-group">
            <label className="form-label">Nome</label>
            <input
              type="text"
              className="form-control"
              value={editForm.name ?? ''}
              onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Cognome</label>
            <input
              type="text"
              className="form-control"
              value={editForm.surname ?? ''}
              onChange={e => setEditForm(f => ({ ...f, surname: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              type="email"
              className="form-control"
              value={editForm.email ?? ''}
              onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Telefono</label>
            <input
              type="text"
              className="form-control"
              value={editForm.phone ?? ''}
              onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Azienda</label>
            <input
              type="text"
              className="form-control"
              value={editForm.companyName ?? ''}
              onChange={e => setEditForm(f => ({ ...f, companyName: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">P. IVA</label>
            <input
              type="text"
              className="form-control"
              value={editForm.vatNumber ?? ''}
              onChange={e => setEditForm(f => ({ ...f, vatNumber: e.target.value }))}
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Codice fiscale</label>
            <input
              type="text"
              className="form-control"
              value={editForm.taxCode ?? ''}
              onChange={e => setEditForm(f => ({ ...f, taxCode: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Città</label>
            <input
              type="text"
              className="form-control"
              value={editForm.city ?? ''}
              onChange={e => handleCityChange(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Paese</label>
            <input
              type="text"
              className="form-control"
              value={editForm.country ?? ''}
              onChange={e => setEditForm(f => ({ ...f, country: e.target.value}))}
              placeholder="Italia"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Regione</label>
            <input
              type="text"
              className="form-control"
              value={editForm.region ?? ''}
              onChange={e => setEditForm(f => ({ ...f, region: e.target.value}))}
              placeholder="Regione"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Provincia</label>
            <input
              type="text"
              className="form-control"
              value={editForm.province ?? ''}
              onChange={e => setEditForm(f => ({ ...f, province: e.target.value }))}
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Indirizzo</label>
            <input
              type="text"
              className="form-control"
              value={editForm.address ?? ''}
              onChange={e => setEditForm(f => ({ ...f, address: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Longitudine</label>
            <input
              type="number"
              className="form-control"
              value={editForm.lon ?? ''}
              onChange={e => setEditForm(f => ({ ...f, lon: e.target.value === '' ? undefined : Number(e.target.value)}))}
              placeholder="41.40338"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Latitudine</label>
            <input
              type="number"
              className="form-control"
              value={editForm.lat ?? ''}
              onChange={e => setEditForm(f => ({ ...f, lat: e.target.value === '' ? undefined : Number(e.target.value)}))}
              placeholder="2.17403"
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Note</label>
            <textarea
              className="form-control"
              rows={3}
              value={editForm.notes ?? ''}
              onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))}
            />
          </div>
        </div>
      </Modal>

      {/* ── CREAZIONE UTENZA ── */}
      <ConfirmModal
        isOpen={createUserModalOpen}
        onClose={() => setCreateUserModalOpen(false)}
        onConfirm={handleCreateUser}
        loading={createLoading}
        title="Conferma creazione utenza"
        buttonText="Crea Utenza"
        danger={false}
        message={createUserModalOpen ? `Crea l'utenza automaticamente per il cliente? Le credenziali di accesso verranno inviate per email all\'utente` : ''}
      />

      <ConfirmModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteCustomer}
        message={`Sei sicuro di voler eliminare il cliente ${customer.name} ${customer.surname}? Tutti i dati associati verranno rimossi.`}
        loading={deleteLoading}
      />

      {/* ── RINNOVO CONTRATTO ── */}
      <ConfirmModal
        isOpen={renewTarget !== null}
        onClose={() => setRenewTarget(null)}
        onConfirm={handleRenewal}
        loading={renewing}
        title="Conferma rinnovo"
        buttonText="Rinnova"
        danger={false}
        message={renewTarget ? `Rinnova il contratto "${renewTarget.title}"? La data di fine verrà estesa in base al tipo (${CONTRACT_TYPE_LABEL[renewTarget.contractType]}).` : ''}
      />

      {/* ── ELIMINA DOCUMENTO ── */}
      <ConfirmModal
        isOpen={deleteDocTarget !== null}
        onClose={() => setDeleteDocTarget(null)}
        onConfirm={handleDocumentDelete}
        loading={deletingDocument}
        message={deleteDocTarget ? `Sei sicuro di voler eliminare il documento "${deleteDocTarget.fileName}"? L'operazione non può essere annullata.` : ''}
      />

      {/* ── MODIFICA CONTRATTO ── */}
      <Modal
        isOpen={contractEditOpen}
        onClose={() => setContractEditOpen(false)}
        title="Modifica contratto"
        icon="fa-solid fa-file-contract"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setContractEditOpen(false)} disabled={contractEditSaving}>Annulla</button>
            <button className="btn btn-primary" onClick={handleContractSave} disabled={contractEditSaving}>
              {contractEditSaving ? <span className="spinner" /> : 'Salva'}
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Titolo <span className="required">*</span></label>
            <input type="text" className="form-control" value={contractEditForm.title} onChange={e => setContractEditForm(f => ({ ...f, title: e.target.value }))} maxLength={200} />
          </div>
          <div className="form-group">
            <label className="form-label">Importo (€) <span className="required">*</span></label>
            <input type="text" inputMode="decimal" className="form-control" value={contractEditForm.amount} onChange={e => handleContractEditAmountChange(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">IVA %</label>
            <input type="text" inputMode="decimal" className="form-control" value={contractEditForm.vatPercentage} onChange={e => handleContractEditVatChange(e.target.value)} onBlur={handleContractEditVatBlur} />
          </div>
          <div className="form-group">
            <label className="form-label">Importo Finale (€)</label>
            <input type="number" className="form-control" value={contractEditForm.totalAmount} disabled={true} title="Applicata l'IVA" />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Descrizione</label>
            <textarea className="form-control" rows={3} value={contractEditForm.description} onChange={e => setContractEditForm(f => ({ ...f, description: e.target.value }))} maxLength={2000} />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Note</label>
            <textarea className="form-control" rows={2} value={contractEditForm.notes} onChange={e => setContractEditForm(f => ({ ...f, notes: e.target.value }))} maxLength={1000} />
          </div>
        </div>
      </Modal>

      {/* ── NUOVO CONTRATTO ── */}
      <Modal
        isOpen={contractCreateOpen}
        onClose={() => setContractCreateOpen(false)}
        title="Nuovo contratto"
        icon="fa-solid fa-file-contract"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setContractCreateOpen(false)} disabled={contractCreateSaving}>Annulla</button>
            <button className="btn btn-primary" onClick={handleContractCreate} disabled={contractCreateSaving}>
              {contractCreateSaving ? <span className="spinner" /> : 'Crea'}
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Preventivo accettato <span className="required">*</span></label>
            <select className="form-control" value={contractCreateForm.quotationId ?? 0} onChange={e => handleContractQuotationChange(Number(e.target.value))}>
              <option value={0}>— Seleziona preventivo —</option>
              {acceptedQuotations.map(q => (
                <option key={q.id} value={q.id}>#{q.number} — {q.title}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">
              Numero <span className="required">*</span>
              {contractNumberLoading && <span className="spinner" style={{ marginLeft: 8, width: 12, height: 12 }} />}
            </label>
            <input type="text" className="form-control" disabled={true} value={contractCreateForm.number ?? ''} onChange={e => setContractCreateForm(f => ({ ...f, number: e.target.value }))} placeholder="es. 2024-001-001" />
          </div>
          <div className="form-group">
            <label className="form-label">Tipo contratto</label>
            <select className="form-control" value={contractCreateForm.contractType ?? ContractType.Semestral} onChange={e => setContractCreateForm(f => ({ ...f, contractType: Number(e.target.value) as ContractType }))}>
              {Object.entries(CONTRACT_TYPE_LABEL).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Titolo <span className="required">*</span></label>
            <input type="text" className="form-control" value={contractCreateForm.title ?? ''} onChange={e => setContractCreateForm(f => ({ ...f, title: e.target.value }))} maxLength={200} />
          </div>
          <div className="form-group">
            <label className="form-label">Data inizio <span className="required">*</span></label>
            <input type="date" className="form-control" value={contractCreateForm.startDate ?? ''} onChange={e => setContractCreateForm(f => ({ ...f, startDate: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Importo (€) <span className="required">*</span></label>
            <input type="text" inputMode="decimal" className="form-control" value={contractCreateForm.amount ?? 0} onChange={e => handleContractCreateAmountChange(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">IVA %</label>
            <input type="text" inputMode="decimal" className="form-control" value={contractCreateForm.vatPercentage ?? 22} onChange={e => handleContractCreateVatChange(e.target.value)} onBlur={handleContractCreateVatBlur} />
          </div>
          <div className="form-group">
            <label className="form-label">Importo Finale (€)</label>
            <input type="number" className="form-control" value={contractCreateTotalAmount} disabled={true} title="Applicata l'IVA" />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Descrizione</label>
            <textarea className="form-control" rows={3} value={contractCreateForm.description ?? ''} onChange={e => setContractCreateForm(f => ({ ...f, description: e.target.value }))} maxLength={2000} />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Note</label>
            <textarea className="form-control" rows={2} value={contractCreateForm.notes ?? ''} onChange={e => setContractCreateForm(f => ({ ...f, notes: e.target.value }))} maxLength={1000} />
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={ticketModalOpen}
        onClose={() => { if (!ticketSaving) setTicketModalOpen(false) }}
        title="Nuovo ticket"
        icon="fa-solid fa-ticket"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setTicketModalOpen(false)} disabled={ticketSaving}>
              Annulla
            </button>
            <button className="btn btn-primary" onClick={handleNewTicket} disabled={ticketSaving}>
              {ticketSaving ? <span className="spinner" /> : 'Crea ticket'}
            </button>
          </>
        }
      >
        <div className="form-group">
          <label className="form-label" htmlFor="new-tck-summary">
            Categoria <span className="required">*</span>
          </label>
          <select
            id="new-tck-summary"
            className="form-control"
            value={ticketForm.summary}
            onChange={e => setTicketForm(f => ({ ...f, summary: e.target.value }))}
          >
            <option value="" disabled>Scegli la categoria del problema</option>
            {TICKET_SUMMARY_GROUPS.map(g => (
              <optgroup key={g.label} label={g.label}>
                {g.options.map(o => <option key={o} value={o}>{o}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="new-tck-description">
            Descrizione <span className="required">*</span>
          </label>
          <textarea
            id="new-tck-description"
            className="form-control"
            rows={5}
            maxLength={1000}
            placeholder="Cosa ha segnalato il cliente, su quale dispositivo, eventuali messaggi di errore…"
            value={ticketForm.description}
            onChange={e => setTicketForm(f => ({ ...f, description: e.target.value }))}
          />
          <div className="text-muted" style={{ fontSize: 12, textAlign: 'right', marginTop: 4 }}>
            {ticketForm.description.length}/1000
          </div>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="new-tck-urgency">Urgenza</label>
          <select
            id="new-tck-urgency"
            className="form-control"
            value={ticketForm.ticketUrgency}
            onChange={e => setTicketForm(f => ({ ...f, ticketUrgency: Number(e.target.value) as TicketUrgency }))}
          >
            {[TicketUrgency.LOW, TicketUrgency.MEDIUM, TicketUrgency.HIGH, TicketUrgency.CRITICAL].map(u => (
              <option key={u} value={u}>{TICKET_URGENCY_INFO[u].text}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">
            <input
              type="checkbox"
              checked={ticketForm.assignToMe}
              onChange={e => setTicketForm(f => ({ ...f, assignToMe: e.target.checked }))}
            />
            {' '}Assegnalo a me
          </label>
        </div>
      </Modal>
    </div>
  )
}
