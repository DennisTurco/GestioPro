// Mirrors C# enums
export enum CustomerType {
  Company = 1,
  PublicAdmin = 2,
  Freelancer = 3,
  Private = 4,
}

export enum QuotationStatus {
  Draft = 1,
  Sent = 2,
  Accepted = 3,
  Rejected = 4,
  Expired = 5,
}

export enum ProductStatus {
  New = 1,
  Used = 2,
}

export enum ItemType {
  Product = 1,
  Service = 2,
}

export enum UserRole {
    Admin = 1,
    Operator = 2,
    Customer = 3,
}

// Mirrors C# DTOs (ASP.NET Core serializes to camelCase)
export interface User {
  id: string
  username: string
  email: string
  name: string
  surname: string
  createdDate: string
  lastUpdateDate: string
  isDisabled: boolean
  emailNotificationsEnabled: boolean
  userRole: UserRole
}

export interface UserRequest {
    username: string
    email: string
    name: string
    surname: string
    emailNotificationsEnabled: boolean
}

export interface UserCreateRequest {
  username: string
  email: string
  name: string
  surname: string
  password: string
  isDisabled: boolean
  emailNotificationsEnabled: boolean
  userRole: UserRole
}

export interface Customer {
  id: number
  userId: string|null
  customerType: CustomerType
  name: string
  surname: string
  email: string
  phone: string
  country?: string
  region?: string
  city?: string
  province?: string
  address?: string
  vatNumber?: string
  companyName?: string
  taxCode?: string
  landline?: string
  lat?: number
  lon?: number
  notes?: string
  insertDate: string
  lastUpdateDate: string
  quotationCount: number
  contractCount: number
}

export interface CustomerRequest {
  customerType: CustomerType
  name: string
  surname: string
  email: string
  phone: string
  country?: string
  region?: string
  city?: string
  province?: string
  address?: string
  vatNumber?: string
  companyName?: string
  taxCode?: string
  landline?: string
  lat?: number
  lon?: number
  notes?: string
}

export interface CityLookupResult {
  city: string
  province?: string
  region?: string
  lat?: number
  lon?: number
}

export interface Product {
  id: number
  categoryId: number
  categoryName: string
  productStatus: ProductStatus
  itemType: ItemType
  code: string
  ean?: string
  name: string
  description?: string
  quantity?: number
  vatPercentage: number
  price: number,
  isSuggested: boolean
}

export interface ProductRequest {
  categoryId: number
  productStatus: ProductStatus
  itemType: ItemType
  code: string
  ean?: string
  name: string
  description?: string
  quantity?: number
  vatPercentage: number
  price: number
  totalAmount: number,
  isSuggested: boolean
}

export interface ProductCategory {
  id: number
  name: string
  description?: string
  creationDate: string
  lastUpdateDate: string
}

export interface ProductCategoryRequest {
  name: string
  description?: string
}

export interface QuotationProduct {
  productId: number
  productName: string
  productCode: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface QuotationProductRequest {
  productId: number
  quantity: number
  productName?: string
  unitPrice?: number
}

export interface Quotation {
  id: number
  customerId: number
  customerName: string
  quotationStatus: QuotationStatus
  number: string
  title: string
  amount: number
  vatPercentage: number
  discountPercentage: number
  description?: string
  notes?: string
  creationDate: string
  lastUpdateDate: string
  issueDate?: string
  validityDate?: string
  isDisabled: boolean
  products: QuotationProduct[]
}

export interface QuotationRequest {
  customerId: number
  quotationStatus: QuotationStatus
  number: string
  title: string
  amount: number
  vatPercentage: number
  discountPercentage: number
  description?: string
  notes?: string
  issueDate?: string
  validityDate?: string
  products: QuotationProductRequest[]
}

export interface Setting {
  code: string
  value?: string
  description?: string
  lastUpdateDate?: string
}

export type SmtpSecurity = 'None' | 'Auto' | 'StartTls' | 'SslOnConnect'

export interface SmtpSettings {
  host?: string
  port?: number
  security: SmtpSecurity
  username?: string
  hasPassword: boolean
}

// password: undefined keeps the saved one, '' removes it
export interface SmtpSettingsRequest {
  host?: string
  port?: number
  security: SmtpSecurity
  username?: string
  password?: string
}

export interface Notification {
  id: number
  userId: string
  summary: string
  description?: string
  isRead: boolean
  creationDate: string
}

export interface Audit {
  id: number
  timestamp: string
  userId: string
  username: string
  action: string
  entityType: string
  entityId: string
  oldValues?: string
  newValues?: string
  ipAddress?: string
}

// Action/EntityType are free-form strings assigned by the backend services (see IAuditService.LogAsync callers)
export const AUDIT_ACTION_LABEL: Record<string, string> = {
  Create: 'Creazione',
  Update: 'Aggiornamento',
  Delete: 'Eliminazione',
}

export const AUDIT_ENTITY_LABEL: Record<string, string> = {
  Customer: 'Cliente',
  Product: 'Prodotto',
  ProductCategory: 'Categoria prodotto',
  Contract: 'Contratto',
  ContractRenewal: 'Rinnovo contratto',
  Quotation: 'Preventivo',
  Settings: 'Impostazione',
  User: 'Utente',
}

export interface LoginAudit {
  id: number
  timestamp: string
  userId?: string
  username: string
  action: string
  status: string
  notes?: string
  statusType: string
  ipAddress?: string
}

export const LOGIN_AUDIT_ACTION_LABEL: Record<string, string> = {
  Login: 'Login',
  Logout: 'Logout',
  Register: 'Registrazione',
}

export const LOGIN_AUDIT_ACTION_STATUS_LABEL: Record<string, string> = {
  Success: 'Successo',
  LoginError: 'Errore Login',
  RegisterError: 'Errore Registrazione'
}

// UI helpers
export const CUSTOMER_TYPE_LABEL: Record<CustomerType, string> = {
  [CustomerType.Company]:     'Azienda',
  [CustomerType.PublicAdmin]: 'Pubblica Amministrazione',
  [CustomerType.Freelancer]:  'Libero Professionista',
  [CustomerType.Private]:     'Privato',
}

export const QUOTATION_STATUS_INFO: Record<QuotationStatus, { text: string; cls: string }> = {
  [QuotationStatus.Draft]:    { text: 'Bozza',     cls: 'badge-muted'   },
  [QuotationStatus.Sent]:     { text: 'Inviato',   cls: 'badge-info'    },
  [QuotationStatus.Accepted]: { text: 'Accettato', cls: 'badge-success' },
  [QuotationStatus.Rejected]: { text: 'Rifiutato', cls: 'badge-danger'  },
  [QuotationStatus.Expired]:  { text: 'Scaduto',   cls: 'badge-warning' },
}

export const PRODUCT_STATUS_INFO: Record<ProductStatus, { text: string; cls: string }> = {
  [ProductStatus.New]:  { text: 'Nuovo', cls: 'badge-success' },
  [ProductStatus.Used]: { text: 'Usato', cls: 'badge-warning' },
}

export const ITEM_TYPE_INFO: Record<ItemType, { text: string; cls: string; icon: string }> = {
  [ItemType.Product]: { text: 'Prodotto', cls: 'badge-info',  icon: 'fa-solid fa-box' },
  [ItemType.Service]: { text: 'Servizio', cls: 'badge-muted', icon: 'fa-solid fa-screwdriver-wrench' },
}

export enum ContractType {
  Monthly   = 0,
  Quarterly = 1,
  Semestral = 2,
  Annual    = 3,
}

export interface CustomerDocument {
  id: number
  customerId: number
  fileName: string
  contentType: string
  sizeBytes: number
  uploadDate: string
}

export interface Contract {
  id: number
  quotationId: number
  contractType: ContractType
  number: string
  title: string
  amount: number
  totalAmount: number
  vatPercentage: number
  description?: string
  notes?: string
  startDate: string
  endDate: string
  filePath?: string
  creationDate: string
  lastUpdateDate: string
  status: string
  customerFullName: string
}

export interface ContractRequest {
  quotationId: number
  contractType: ContractType
  number: string
  title: string
  amount: number
  vatPercentage: number
  description?: string
  notes?: string
  filePath?: string
  startDate: string
}

export const CONTRACT_TYPE_LABEL: Record<ContractType, string> = {
  [ContractType.Monthly]:   'Mensile',
  [ContractType.Quarterly]: 'Trimestrale',
  [ContractType.Semestral]: 'Semestrale',
  [ContractType.Annual]:    'Annuale',
}

export const CONTRACT_STATUS_CLS: Record<string, string> = {
  'Attivo':       'badge-success',
  'In scadenza':  'badge-warning',
  'Scaduto':      'badge-danger',
}

export interface ContractRenewal {
  id: number
  contractId: number
  amount: number
  startDate: string
  endDate: string
  renewalDate: string
  notes?: string
}

export interface ContractRenewalRequest {
  contractId: number
  amount: number
  startDate: string
  notes?: string
}

export interface PortalContract {
  title: string
  number: string
  endDate: string
  status: string
}

export interface PortalProduct {
  id: number
  name: string
  description: string | null
  itemType: ItemType
}

export interface PortalTicket {
  id: number
  summary: string
  ticketStatus: TicketStatus
}

// values match the backend enum (GestioPro.Common.Enums.TicketStatus)
export enum TicketStatus {
  TODO = 1,
  INPROGRESS = 2,
  DONE = 3,
  REJECTED = 4,
}

// values match the backend enum (GestioPro.Common.Enums.TicketUrgency)
export enum TicketUrgency {
  LOW = 1,
  MEDIUM = 2,
  HIGH = 3,
  CRITICAL = 4,
}

export const TICKET_URGENCY_LABEL: Record<TicketUrgency, string> = {
  [TicketUrgency.LOW]: 'Bassa: posso aspettare',
  [TicketUrgency.MEDIUM]: 'Media: mi rallenta il lavoro',
  [TicketUrgency.HIGH]: 'Alta: non riesco a lavorare',
  [TicketUrgency.CRITICAL]: "Critica: è bloccata tutta l'attività",
}

// preset ticket summaries (max 50 chars, like Ticket.Summary) grouped by category
export const TICKET_SUMMARY_GROUPS: { label: string; options: string[] }[] = [
  {
    label: 'Computer e dispositivi',
    options: [
      'Il computer non si accende',
      'Il computer è lento o si blocca',
      'Problema con la stampante o lo scanner',
      'Problema con monitor, tastiera o mouse',
    ],
  },
  {
    label: 'Internet e rete',
    options: [
      'Internet non funziona',
      'Problema con il Wi-Fi',
      'Problema con la posta elettronica',
    ],
  },
  {
    label: 'Programmi',
    options: [
      'Un programma non funziona',
      'Installazione o aggiornamento di un programma',
    ],
  },
  {
    label: 'Sicurezza e dati',
    options: [
      'Virus, malware o email sospette',
      'Recupero di dati o backup',
      'Accesso ad account o password',
    ],
  },
  {
    label: 'Altro',
    options: [
      'Richiesta di informazioni',
      'Altro problema',
    ],
  },
]

export const TICKET_URGENCY_INFO: Record<TicketUrgency, { text: string; cls: string }> = {
  [TicketUrgency.LOW]: { text: 'Bassa', cls: 'badge-muted' },
  [TicketUrgency.MEDIUM]: { text: 'Media', cls: 'badge-info' },
  [TicketUrgency.HIGH]: { text: 'Alta', cls: 'badge-warning' },
  [TicketUrgency.CRITICAL]: { text: 'Critica', cls: 'badge-danger' },
}

export interface Ticket {
  id: number
  customerId: number
  requestingUserId: string
  assignedUserId: string | null
  summary: string
  description: string
  notes: string | null
  resolvingNotes: string | null
  ticketStatus: TicketStatus
  ticketUrgency: TicketUrgency
  createdDate: string
  resolutionDate: string | null
  lastUpdateDate: string
  ticketCostAmount: number | null
  underContract: boolean
  customerName: string
  customerCompanyName: string | null
  requestingUserName: string
  assignedUserName: string | null
}

// mirrors TicketRequestDTO (PUT /tickets/{id})
export interface TicketRequest {
  customerId: number
  requestingUserId: string
  assignedUserId: string | null
  summary: string
  description: string
  notes: string | null
  resolvingNotes: string | null
  ticketStatus: TicketStatus
  ticketUrgency: TicketUrgency
  createdDate: string
  resolutionDate: string | null
  lastUpdateDate: string
  ticketCostAmount: number | null
  underContract: boolean
}

export interface PortalTicketRequest {
  summary: string
  description: string
  ticketUrgency: TicketUrgency
}

export const TICKET_STATUS_INFO: Record<TicketStatus, { text: string; cls: string }> = {
  [TicketStatus.TODO]: { text: 'Da fare', cls: 'badge-muted' },
  [TicketStatus.INPROGRESS]: { text: 'In corso', cls: 'badge-warning' },
  [TicketStatus.DONE]: { text: 'Completato', cls: 'badge-success'},
  [TicketStatus.REJECTED]: { text: 'Annullato', cls: 'badge-danger' },
}

export interface PortalDashboard {
  name: string
  surname: string
  companyName: string | null
  contract: PortalContract | null
  suggestedProducts: PortalProduct[]
  openedTickets: PortalTicket[]
  interventionInProgress: PortalIntervention | null
}

// mirrors PortalInterventionDTO: the remote session currently open on the customer
export interface PortalIntervention {
  id: number
  startDate: string
  operatorFullName: string
}

// mirrors InterventionResponseDTO; "in corso" = endDate null
export interface Intervention {
  id: number
  customerId: number
  ticketId: number | null
  assignedUserId: string
  notes: string | null
  startDate: string
  endDate: string | null
  customerName: string
  customerCompanyName: string | null
  assignedUserName: string
  ticketSummary: string | null
}

// mirrors InterventionRequestDTO (POST /interventions)
export interface InterventionRequest {
  customerId: number
  ticketId: number | null
  assignedUserId: string
  notes: string | null
}
