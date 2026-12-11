import { useState, useEffect } from "react";
import { UserCreateRequest, User, UserRole } from "../types";
import { formatDate } from "../utils/date";
import { useToast } from "../context/ToastContext";
import EmptyState from "../components/ui/EmptyState";
import Modal from "../components/ui/Modal";
import { UserAPI } from "../services/user.api";
import TablePagination from '../components/ui/TablePagination'

const EMPTY_FORM: UserCreateRequest = {
    name: '',
    surname: '',
    username: '',
    email: '',
    password: '',
    isDisabled: false,
    emailNotificationsEnabled: true,
    userRole: UserRole.Operator,
}

export default function Utenti() {
  const { showToast } = useToast();

  const [managerUsers, setManagerUsers] = useState<User[]>([]);
  const [customerUsers, setCustomerUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, _] = useState(false);

  const [searchManagers, setSearchManagers] = useState('')
  const [searchCustomers, setSearchCustomers] = useState('')
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('')

    const [modalOpen, setModalOpen] = useState(false)
    const [modalPasswordOpen, setPasswordModalOpen] = useState(false)
    const [editTarget, setEditTarget] = useState<User | null>(null)
    const [form, setForm] = useState<UserCreateRequest>(EMPTY_FORM)
    const [saving, setSaving] = useState(false)

    const [pwForm, setPwForm] = useState({
        pwd: '',
        confirm: '',
    })

  useEffect(() => {
    document.title = "Utenti | GestioPro";
    loadUsers();
  }, []);

  const [pageManagers, setPageManagers] = useState(1)
  const [pageCustomers, setPageCustomers] = useState(1)
  const pageSize = 20

  useEffect(() => {
    setPageManagers(1)
  }, [searchManagers, roleFilter])

  useEffect(() => {
    setPageCustomers(1)
  }, [searchCustomers])

  if (loading) {
    return (
      <div className="text-center" style={{ padding: "64px 0" }}>
        <div className="spinner" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center" style={{ padding: "64px 0" }}>
        <p className="text-muted">Non raggiungibile</p>
      </div>
    );
  }

  async function loadUsers() {
    setLoading(true);
    try {
      const users = await UserAPI.getAll();
      setManagerUsers(users.filter((f) => f.userRole === UserRole.Admin || f.userRole === UserRole.Operator));
      setCustomerUsers(users.filter((f) => f.userRole === UserRole.Customer));
    } catch (err: unknown) {
      showToast(
        err instanceof Error
          ? err.message
          : "Errore nel caricamento degli utenti",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditTarget(null);
    setForm(EMPTY_FORM);
    setPwForm({ pwd: '', confirm: '' });
    setModalOpen(true);
  }

  function openEdit(user: User) {
    setEditTarget(user);
    setForm({ userRole: user.userRole, name: user.name, surname: user.surname, email: user.email, username: user.username, password: '', isDisabled: user.isDisabled, emailNotificationsEnabled: user.emailNotificationsEnabled });
    setModalOpen(true);
  }

  function openPasswordReset(user: User) {
    setEditTarget(user);
    setPwForm({ pwd: '', confirm: '' });
    setPasswordModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditTarget(null);
    setForm(EMPTY_FORM);
    setPwForm({ pwd: '', confirm: '' });
  }

  function closeModalPassword() {
    setPasswordModalOpen(false);
  }

  async function handleSave() {
    if (!form.name.trim()) {
      showToast("Il nome è obbligatorio", "warning");
      return;
    }
    if (!form.surname.trim()) {
      showToast("Il cognome è obbligatorio", "warning");
      return;
    }
    if (!form.email.trim()) {
      showToast("L'email è obbligatoria", "warning");
      return;
    }
    if (!form.username.trim()) {
      showToast("Lo username è obbligatorio", "warning");
      return;
    }
    if (!editTarget) {
      const valid = await passwordValidation();
      if (!valid) return;
    }
    const payload = editTarget
      ? form
      : { ...form, password: pwForm.pwd };
    setSaving(true);
    try {
      if (editTarget) {
        const updated = await UserAPI.updateForced(editTarget.id, payload);
        replaceUser(updated);
        showToast("Utente aggiornato", "success");
      } else {
        await UserAPI.create(payload);
        await loadUsers();
        showToast("Utente creato", "success");
      }
      closeModal();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Errore durante il salvataggio",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  // the edited user can be in either list (system users or customers)
  function replaceUser(updated: User) {
    const swap = (prev: User[]) => prev.map((u) => (u.id === updated.id ? updated : u));
    setManagerUsers(swap);
    setCustomerUsers(swap);
  }

  async function handlePasswordReset() {
    const valid = await passwordValidation();
    if (!valid) return;
    if (!editTarget) return;
    setSaving(true);
    try {
      const updated = await UserAPI.updatePswForced(editTarget.id, pwForm.pwd);
      replaceUser(updated);
      showToast("Password aggiornata", "success");
      closeModalPassword();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Errore durante il salvataggio",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  async function passwordValidation() {
    if (!pwForm.pwd || !pwForm.confirm) {
      showToast('Compila tutti i campi password', 'warning')
      return false
    }
    if (pwForm.pwd !== pwForm.confirm) {
      showToast('Le nuove password non coincidono', 'error')
      return false
    }
    if (pwForm.pwd.length < 6) {
      showToast('La password deve essere di almeno 6 caratteri', 'warning')
      return false
    }
    return true
  }

  function exportManagersCsv() {
    const header = ["Ruolo", "Nome", "Cognome", "Username", "Email", "DataCreazione", "DataUltimaModifica", "Attivo", "NotificheAttive"];
    const rows = managersFiltered.map((u) => [
      `"${u.userRole.toString().replace(/"/g, '""')}"`,
      `"${u.name.replace(/"/g, '""')}"`,
      `"${u.surname.replace(/"/g, '""')}"`,
      `"${u.username.replace(/"/g, '""')}"`,
      `"${u.email.replace(/"/g, '""')}"`,
      `"${formatDate(u.createdDate)}"`,
      `"${formatDate(u.lastUpdateDate)}"`,
      `"${!u.isDisabled}"`,
      `"${u.emailNotificationsEnabled}"`,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "utenti_di_sistema.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportCustomersCsv() {
    const header = ["Nome", "Cognome", "Username", "Email", "DataCreazione", "DataUltimaModifica", "Attivo", "NotificheAttive"];
    const rows = customersFiltered.map((u) => [
      `"${u.name.replace(/"/g, '""')}"`,
      `"${u.surname.replace(/"/g, '""')}"`,
      `"${u.username.replace(/"/g, '""')}"`,
      `"${u.email.replace(/"/g, '""')}"`,
      `"${formatDate(u.createdDate)}"`,
      `"${formatDate(u.lastUpdateDate)}"`,
      `"${!u.isDisabled}"`,
      `"${u.emailNotificationsEnabled}"`,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "utenti_clienti.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const managersFiltered = managerUsers.filter((u) => {
    const q = searchManagers.toLowerCase();
    if (roleFilter !== '' && u.userRole !== roleFilter) return false;
    return (
      u.name.toLowerCase().includes(q) ||
      u.surname.toLowerCase().includes(q) ||
      u.email.toLocaleLowerCase().includes(q) ||
      u.username.toLocaleLowerCase().includes(q)
    );
  });

   const customersFiltered = customerUsers.filter((u) => {
    const q = searchCustomers.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.surname.toLowerCase().includes(q) ||
      u.email.toLocaleLowerCase().includes(q) ||
      u.username.toLocaleLowerCase().includes(q)
    );
  });

    const totalManagersPages = Math.max(1, Math.ceil(managersFiltered.length / pageSize));
  const currentManagersPage = Math.min(pageManagers, totalManagersPages);
  const paginatedManagers = managersFiltered.slice(
    (currentManagersPage - 1) * pageSize,
    currentManagersPage * pageSize,
  );

  const totalCustomersPages = Math.max(1, Math.ceil(customersFiltered.length / pageSize));
  const currentCustomersPage = Math.min(pageCustomers, totalCustomersPages);
  const paginatedCustomers = customersFiltered.slice(
    (currentCustomersPage - 1) * pageSize,
    currentCustomersPage * pageSize,
  );

  const filteringManagers = searchManagers !== '' || roleFilter !== '';

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24,}}>
        <h1 className="page-title"> <i className="fa-solid fa-users-gear"></i> Utenti</h1>
        <div className="page-actions">
          <button className="btn btn-primary btn-sm" onClick={openCreate}>
            <i className="fa-solid fa-circle-plus" /> Nuovo utente
          </button>
        </div>
      </div>

      <div className="grid-3 mb-24">
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-user-shield" /></div>
          <div className="kpi-label">Amministratori attivi</div>
          <div className="kpi-value">{managerUsers.filter(x => x.userRole === UserRole.Admin && !x.isDisabled).length}</div>
          <div className="kpi-delta">&nbsp;</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-user-tie" /></div>
          <div className="kpi-label">Operatori attivi</div>
          <div className="kpi-value">{managerUsers.filter(x => x.userRole === UserRole.Operator && !x.isDisabled).length}</div>
          <div className="kpi-delta">&nbsp;</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><i className="fa-solid fa-user" /></div>
          <div className="kpi-label">Clienti attivi</div>
          <div className="kpi-value">{customerUsers.filter(x => !x.isDisabled).length}</div>
          <div className="kpi-delta">&nbsp;</div>
        </div>
      </div>

             {/* UTENTI DI SISTEMA */}
      <div className="card table-card mb-24">
        <div className="card-header">
          <span><i className="fa-solid fa-user-shield" /> Utenti di sistema</span>
        </div>
        <div className="toolbar">
          <div className="search-bar">
            <i className="fa-solid fa-magnifying-glass search-icon" />
            <input
              type="text"
              className="form-control"
              placeholder="Cerca per nome, username o email..."
              autoComplete="off"
              value={searchManagers}
              onChange={(e) => setSearchManagers(e.target.value)}
            />
          </div>
          <select
            className="form-control"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value === '' ? '' : Number(e.target.value) as UserRole)}
          >
            <option value="">Tutti i ruoli</option>
            <option value={UserRole.Admin}>Admin</option>
            <option value={UserRole.Operator}>Operatore</option>
          </select>
          <div className="toolbar-right">
            <button className="btn btn-ghost btn-sm" onClick={exportManagersCsv} title="Esporta CSV">
              <i className="fa-solid fa-download" /> Esporta
            </button>
          </div>
        </div>

        {managersFiltered.length === 0 ? (
          <EmptyState
            message={filteringManagers ? "Nessun utente trovato" : "Nessun utente presente"}
            actionLabel={!filteringManagers ? "Nuovo utente" : undefined}
            onAction={!filteringManagers ? openCreate : undefined}
          />
        ) : (
          <>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="col-center">Ruolo</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Nome</th>
                    <th>Cognome</th>
                    <th>Data creazione</th>
                    <th>Data modifica</th>
                    <th className="col-center">Attivo</th>
                    <th className="col-center">Notifiche email</th>
                    <th className="col-actions">Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedManagers.map((usr) => (
                    <tr key={usr.id}>
                      <td className="col-center">
                        <i className={usr.userRole === UserRole.Admin ? "fa-solid fa-user-shield" : "fa-solid fa-user-tie"} />
                      </td>
                      <td><strong>{usr.username}</strong></td>
                      <td>{usr.email}</td>
                      <td>{usr.name}</td>
                      <td>{usr.surname}</td>
                      <td>{formatDate(usr.createdDate)}</td>
                      <td>{formatDate(usr.lastUpdateDate)}</td>
                      <td className="col-center">
                        <i className={usr.isDisabled ? "fa-solid fa-circle-xmark icon-no" : "fa-solid fa-circle-check icon-yes"} />
                      </td>
                      <td className="col-center">
                        <i className={usr.emailNotificationsEnabled ? "fa-solid fa-circle-check icon-yes" : "fa-solid fa-circle-xmark icon-no"} />
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-sm btn-icon" title="Modifica" disabled={usr.userRole === UserRole.Admin} onClick={() => openEdit(usr)}>
                            <i className="fa-solid fa-pen" />
                          </button>
                          <button className="btn btn-ghost btn-sm btn-icon btn-icon-warning" title="Resetta la password" disabled={usr.userRole === UserRole.Admin} onClick={() => openPasswordReset(usr)}>
                            <i className="fa-solid fa-key" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination page={currentManagersPage} totalPages={totalManagersPages} totalItems={managersFiltered.length} pageSize={pageSize} itemLabel="utenti" onPageChange={setPageManagers} />
          </>
        )}
      </div>

      {/* UTENTI CLIENTI */}
      <div className="card table-card">
        <div className="card-header">
          <span><i className="fa-solid fa-user" /> Utenti clienti</span>
        </div>
        <div className="toolbar">
          <div className="search-bar">
            <i className="fa-solid fa-magnifying-glass search-icon" />
            <input
              type="text"
              className="form-control"
              placeholder="Cerca per nome, username o email..."
              autoComplete="off"
              value={searchCustomers}
              onChange={(e) => setSearchCustomers(e.target.value)}
            />
          </div>
          <div className="toolbar-right">
            <button className="btn btn-ghost btn-sm" onClick={exportCustomersCsv} title="Esporta CSV">
              <i className="fa-solid fa-download" /> Esporta
            </button>
          </div>
        </div>

        {customersFiltered.length === 0 ? (
          <EmptyState message={searchCustomers ? "Nessun utente trovato" : "Nessun utente cliente presente"} />
        ) : (
          <>
            <div className="table-wrapper">
              <table className="data-table">
                                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Nome</th>
                    <th>Cognome</th>
                    <th>Data creazione</th>
                    <th>Data modifica</th>
                    <th className="col-center">Attivo</th>
                    <th className="col-center">Notifiche email</th>
                    <th className="col-actions">Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedCustomers.map((usr) => (
                    <tr key={usr.id}>
                      <td><strong>{usr.username}</strong></td>
                      <td>{usr.email}</td>
                      <td>{usr.name}</td>
                      <td>{usr.surname}</td>
                      <td>{formatDate(usr.createdDate)}</td>
                      <td>{formatDate(usr.lastUpdateDate)}</td>
                      <td className="col-center">
                        <i className={usr.isDisabled ? "fa-solid fa-circle-xmark icon-no" : "fa-solid fa-circle-check icon-yes"} />
                      </td>
                      <td className="col-center">
                        <i className={usr.emailNotificationsEnabled ? "fa-solid fa-circle-check icon-yes" : "fa-solid fa-circle-xmark icon-no"} />
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-sm btn-icon" title="Modifica" onClick={() => openEdit(usr)}>
                            <i className="fa-solid fa-pen" />
                          </button>
                          <button className="btn btn-ghost btn-sm btn-icon btn-icon-warning" title="Resetta la password" onClick={() => openPasswordReset(usr)}>
                            <i className="fa-solid fa-key" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination page={currentCustomersPage} totalPages={totalCustomersPages} totalItems={customersFiltered.length} pageSize={pageSize} itemLabel="utenti" onPageChange={setPageCustomers} />
          </>
        )}
      </div>

      {/* EDIT AND CREATE MODAL */}
      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={editTarget ? "Modifica utente" : "Nuovo utente"}
        icon={editTarget ? "fa-solid fa-pen" : "fa-solid fa-plus"}
        footer={
          <>
            <button
              className="btn btn-ghost"
              onClick={closeModal}
              disabled={saving}
            >
              Annulla
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? (
                <span className="spinner" />
              ) : editTarget ? (
                "Salva modifiche"
              ) : (
                "Crea utente"
              )}
            </button>
          </>
        }
      >
        <div className="form-group">
          <label className="form-label" htmlFor="usr-username">
            Username <span className="required">*</span>
          </label>
          <input
            id="usr-username"
            type="text"
            className="form-control"
            placeholder="Username utente"
            maxLength={50}
            value={form.username}
            onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="usr-email">
            Email <span className="required">*</span>
          </label>
          <input
            id="usr-email"
            type="text"
            className="form-control"
            placeholder="Email utente"
            maxLength={50}
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="usr-name">
            Nome <span className="required">*</span>
          </label>
          <input
            id="usr-name"
            type="text"
            className="form-control"
            placeholder="Nome utente"
            maxLength={50}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="usr-surname">
            Cognome <span className="required">*</span>
          </label>
          <input
            id="usr-surname"
            type="text"
            className="form-control"
            placeholder="Cognome utente"
            maxLength={50}
            value={form.surname}
            onChange={(e) => setForm((f) => ({ ...f, surname: e.target.value }))}
          />
        </div>
        {/* i clienti hanno sempre il ruolo Cliente: non si cambia da qui */}
        {form.userRole !== UserRole.Customer && (
            <div className="form-group" >
                <label className="form-label" htmlFor="usr-role">
                    Ruolo
                </label>
                <select
                    id="usr-role"
                    className="form-control"
                    value={form.userRole}
                    onChange={(e) => setForm((f) => ({ ...f, userRole: Number(e.target.value) as UserRole }))}
                >
                    <option value={UserRole.Admin}>Admin</option>
                    <option value={UserRole.Operator}>Operatore</option>
                </select>
            </div>
        )}
        <div className="form-group">
          <label className="form-label">
            <input
              type="checkbox"
              checked={form.emailNotificationsEnabled}
              onChange={(e) => setForm((f) => ({ ...f, emailNotificationsEnabled: e.target.checked }))}
            />
            {' '}Notifiche Email
          </label>
        </div>
        <div className="form-group">
          <label className="form-label">
            <input
              type="checkbox"
              checked={form.isDisabled}
              onChange={(e) => setForm((f) => ({ ...f, isDisabled: e.target.checked }))}
            />
            {' '}Disabilitato
          </label>
        </div>
        <div className="form-group" style={{ display: !editTarget ? 'block' : 'none' }}>
          <label className="form-label" htmlFor="usr-password">
            Password
          </label>
          <input
            id="usr-password"
            type="password"
            className="form-control"
            placeholder="••••••••"
            autoComplete="new-password"
            maxLength={50}
            value={pwForm.pwd}
            onChange={(e) => setPwForm((f) => ({ ...f, pwd: e.target.value }))}
          />
        </div>
        <div className="form-group" style={{ display: !editTarget ? 'block' : 'none' }}>
          <label className="form-label" htmlFor="usr-password-repeat">
            Ripeti la Password
          </label>
          <input
            id="usr-password-repeat"
            type="password"
            className="form-control"
            placeholder="••••••••"
            autoComplete="new-password"
            maxLength={50}
            value={pwForm.confirm}
            onChange={(e) => setPwForm((f) => ({ ...f, confirm: e.target.value }))}
          />
        </div>
      </Modal>

      <Modal
        isOpen={modalPasswordOpen}
        onClose={closeModalPassword}
        title={"Modifica forzatamente la password"}
        icon={"fa-solid fa-pen"}
        footer={
          <>
            <button
              className="btn btn-ghost"
              onClick={closeModalPassword}
              disabled={saving}
            >
              Annulla
            </button>
            <button
              className="btn btn-primary"
              onClick={handlePasswordReset}
              disabled={saving}
            >
              {saving ? <span className="spinner" /> : "Resetta la password"}
            </button>
          </>
        }
      >
        <div className="form-group">
          <label className="form-label" htmlFor="usr-pwd-reset">
            Nuova Password
          </label>
          <input
            id="usr-pwd-reset"
            type="password"
            className="form-control"
            placeholder="••••••••"
            autoComplete="new-password"
            maxLength={50}
            value={pwForm.pwd}
            onChange={(e) => setPwForm((f) => ({ ...f, pwd: e.target.value }))}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="usr-pwd-reset-repeat">
            Ripeti la Password
          </label>
          <input
            id="usr-pwd-reset-repeat"
            type="password"
            className="form-control"
            placeholder="••••••••"
            autoComplete="new-password"
            maxLength={50}
            value={pwForm.confirm}
            onChange={(e) => setPwForm((f) => ({ ...f, confirm: e.target.value }))}
          />
        </div>
      </Modal>

    </div>
  );
}
