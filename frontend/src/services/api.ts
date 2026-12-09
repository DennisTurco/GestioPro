import type { Customer, CustomerRequest, CityLookupResult, Product, ProductRequest, ProductCategory, ProductCategoryRequest, Quotation, QuotationRequest, QuotationStatus, Setting, SmtpSettings, SmtpSettingsRequest, Contract, ContractRequest, ContractRenewal, ContractRenewalRequest, Audit, Notification, CustomerDocument, LoginAudit } from '../types'

// The packaged Electron app loads the UI via the custom app:// scheme (see
// electron/main.js) and talks to its own bundled backend over plain loopback
// HTTP - no TLS cert would be trusted for it on an end-user machine.
const API_BASE = window.location.protocol === 'app:'
    ? 'http://localhost:7160/api/v1'
    : window.location.origin + '/api/v1'

export class ApiError extends Error {
    status: number
    constructor(status: number, message: string) {
        super(message)
        this.status = status
        this.name = 'ApiError'
    }
}

export async function apiFetch<T = unknown>(endpoint: string, opts: RequestInit = {}): Promise<T> {
    const token = localStorage.getItem('auth_token')
    const response = await fetch(API_BASE + endpoint, {
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(opts.headers ?? {}),
        },
        ...opts,
    })

    if (!response.ok) {
        // response.json() consumes the body stream even when JSON.parse fails inside it,
        // so a second response.text() call afterward always throws "body stream already
        // read" - masking the real error behind a generic message. Read the body once as
        // text, then try to parse it, instead of calling json() and text() on the same
        // already-drained stream.
        let msg = response.statusText || 'Errore server'
        try {
            const text = await response.text()
            if (text) {
                try {
                    const data = JSON.parse(text)
                    msg = data.errors?.[0]?.defaultMessage || data.message || data.title || msg
                } catch {
                    msg = text.slice(0, 200)
                }
            }
        } catch { /* noop - keep the statusText fallback */ }

        // A 401 on a request that carried a token means that token is no longer valid
        // (expired, or the account was disabled) - the app was otherwise fully logged
        // in, so every other page would just keep failing with this same opaque error
        // forever. Clear it and let AuthContext react (it listens for this event and
        // resets its user state, which Layout's route guard turns into a redirect to
        // /login via React Router - a real window.location navigation must NOT be used
        // here: the packaged app serves everything through a custom app:// protocol
        // that only resolves real files (index.html, assets/...), not client-side
        // routes like /login, so a hard navigation to it renders a blank/black window.
        if (response.status === 401 && token) {
            localStorage.removeItem('auth_token')
            window.dispatchEvent(new Event('auth:unauthorized'))
        }

        throw new ApiError(response.status, msg)
    }

    if (response.status === 204) return null as T
    const ct = response.headers.get('content-type')
    return ct?.includes('application/json') ? response.json() : response.text() as unknown as T
}

export const ClientiAPI = {
    getAll: () => apiFetch<Customer[]>('/customers'),
    getById: (id: number) => apiFetch<Customer>(`/customers/${id}`),
    create: (data: CustomerRequest) => apiFetch<Customer>('/customers', { method: 'POST', body: JSON.stringify(data) }),
    createUser: (data: CustomerRequest, id: number) => apiFetch<Customer>(`/customers/create-user/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    update: (id: number, data: CustomerRequest) => apiFetch<Customer>(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => apiFetch<null>(`/customers/${id}`, { method: 'DELETE' }),
}

export const LocationAPI = {
    lookupCity: (city: string) => apiFetch<CityLookupResult>(`/locations/lookup/${encodeURIComponent(city)}`),
}

export const ProductAPI = {
    getAll: () => apiFetch<Product[]>('/products'),
    getById: (id: number) => apiFetch<Product>(`/products/${id}`),
    create: (data: ProductRequest) => apiFetch<Product>('/products', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: ProductRequest) => apiFetch<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => apiFetch<null>(`/products/${id}`, { method: 'DELETE' }),
}

export const ProductCategoryAPI = {
    getAll: () => apiFetch<ProductCategory[]>('/product-categories'),
    create: (data: ProductCategoryRequest) => apiFetch<ProductCategory>('/product-categories', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: ProductCategoryRequest) => apiFetch<ProductCategory>(`/product-categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => apiFetch<null>(`/product-categories/${id}`, { method: 'DELETE' }),
}

export const QuotationAPI = {
    getAll: () => apiFetch<Quotation[]>('/quotations'),
    getById: (id: number) => apiFetch<Quotation>(`/quotations/${id}`),
    create: (data: QuotationRequest) => apiFetch<Quotation>('/quotations', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: QuotationRequest) => apiFetch<Quotation>(`/quotations/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => apiFetch<null>(`/quotations/${id}`, { method: 'DELETE' }),
    statusUpdate: (id: number, status: QuotationStatus) => apiFetch<null>(`/quotations/${id}/status`, { method: 'PATCH', body: JSON.stringify(status) }),
    getNextNumber: () => apiFetch<string>('/quotations/next-number'),
}

export const SettingsAPI = {
    getAll: () => apiFetch<Setting[]>('/settings'),
    update: (code: string, value: string) => apiFetch<null>(`/settings/${code}`, { method: 'PUT', body: JSON.stringify({ value }) }),
    getSmtp: ()                          => apiFetch<SmtpSettings>('/settings/smtp'),
    // URL dell'immagine, da usare direttamente come <img src>: risponde 404 se non c'è un logo
    iconUrl: `${API_BASE}/settings/icon`,
    getCompanyName: ()                   => apiFetch<string>('/settings/company-name'),
    updateSmtp: (data: SmtpSettingsRequest) => apiFetch<SmtpSettings>('/settings/smtp', { method: 'PUT', body: JSON.stringify(data) }),
    testSmtp: (data: SmtpSettingsRequest)   => apiFetch<{ sentTo: string }>('/settings/smtp/test', { method: 'POST', body: JSON.stringify(data) }),
}

export const ContractAPI = {
    getAll: ()                              => apiFetch<Contract[]>('/contracts'),
    getById: (id: number)                   => apiFetch<Contract>(`/contracts/${id}`),
    create: (data: ContractRequest)         => apiFetch<Contract>('/contracts', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: ContractRequest) => apiFetch<Contract>(`/contracts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    getNextNumber: (quotationId: number, quotationNumber: string) => apiFetch<string>(`/contracts/next-number?quotationId=${quotationId}&quotationNumber=${encodeURIComponent(quotationNumber)}`),
    renewal: (id: number)                   => apiFetch<Contract>(`/contracts/renewal?contractId=${id}`, { method: 'POST' }),
    delete: (id: number)                     => apiFetch<null>(`/contracts/${id}`, { method: 'DELETE' }),
}

export const ContractRenewalAPI = {
    getByContractId: (contractId: number)    => apiFetch<ContractRenewal[]>(`/contract-renewals/${contractId}`),
    create: (data: ContractRenewalRequest)   => apiFetch<ContractRenewal>('/contract-renewals', { method: 'POST', body: JSON.stringify(data) }),
    delete: (id: number)                     => apiFetch<null>(`/contract-renewals/${id}`, { method: 'DELETE' }),
}

export const CustomerDocumentAPI = {
    getByCustomerId: (customerId: number) => apiFetch<CustomerDocument[]>(`/customers/${customerId}/documents`),
    upload: async (customerId: number, file: File) => {
        const token = localStorage.getItem('auth_token')
        const formData = new FormData()
        formData.append('file', file)

        const response = await fetch(`${API_BASE}/customers/${customerId}/documents`, {
            method: 'POST',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: formData,
        })

        if (!response.ok) {
            let msg = response.statusText || 'Errore durante il caricamento'
            try {
                const data = await response.json()
                msg = data.title || data.message || msg
            } catch { /* noop - keep the statusText fallback */ }
            throw new ApiError(response.status, msg)
        }

        return response.json() as Promise<CustomerDocument>
    },
    download: async (id: number, fileName: string) => {
        const token = localStorage.getItem('auth_token')
        const response = await fetch(`${API_BASE}/customer-documents/${id}/download`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!response.ok) throw new ApiError(response.status, 'Errore durante il download del file')

        const blob = await response.blob()
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = fileName
        a.click()
        URL.revokeObjectURL(url)
    },
    open: async (id: number) => {
        const token = localStorage.getItem('auth_token')
        const response = await fetch(`${API_BASE}/customer-documents/${id}/download`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!response.ok) throw new ApiError(response.status, 'Errore durante l\'apertura del file')

        const blob = await response.blob()
        const url = URL.createObjectURL(blob)
        window.open(url, '_blank')
    },
    delete: (id: number) => apiFetch<null>(`/customer-documents/${id}`, { method: 'DELETE' }),
}

export const AuditAPI = {
    getAll: ()              => apiFetch<Audit[]>('/audit'),
    getById: (id: number)   => apiFetch<Audit>(`/audit/${id}`),
}

export const LoginAuditAPI = {
    getAll: ()              => apiFetch<LoginAudit[]>('/audit-login')
}

export const NotificationAPI = {
    getAll: ()              => apiFetch<Notification[]>('/notifications'),
    markAsRead: (id: number) => apiFetch<Notification>(`/notifications?id=${id}`, { method: 'PUT' }),
    delete: (id: number)    => apiFetch<null>(`/notifications/${id}`, { method: 'DELETE' }),
}
