import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { MapView } from "./components/MapView"
import { CitizenHome } from "./components/CitizenHome"
import { CitizenCalendar } from "./components/CitizenCalendar"
import { Icon } from "./components/Icon"
import {
  API_URL,
  api,
  geocode,
  lookupCep,
  readSession,
  saveSession,
  type Address,
  type Report,
  type Route,
  type Session,
  type Tracking,
  type Truck,
  type User,
} from "./lib/api"

type Page = "map" | "routes" | "address" | "reports" | "manage"
const weekdays = ["", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"]
const reportTypes: Record<string, string> = {
  missed_collection: "Coleta não realizada",
  overflowing_bin: "Lixeira transbordando",
  illegal_dumping: "Descarte irregular",
  other: "Outro problema",
}
const reportStatuses: Record<string, string> = {
  open: "Aberto",
  in_progress: "Em análise",
  resolved: "Resolvido",
}
const emptyAddress: Address = {
  postalCode: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "Belém",
  state: "PA",
}

function SectionTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description?: string
}) {
  return (
    <div className="section-title">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

function AuthDialog({
  onClose,
  onLogin,
}: {
  onClose: () => void
  onLogin: (session: Session) => void
}) {
  const [mode, setMode] = useState<"login" | "register">("login")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setBusy(true)
    const data = new FormData(event.currentTarget)
    const email = String(data.get("email") || "")
    const password = String(data.get("password") || "")
    try {
      if (mode === "register")
        await api("/users", {
          method: "POST",
          body: { name: String(data.get("name") || ""), email, password },
        })
      onLogin(await api<Session>("/sessions", { method: "POST", body: { email, password } }))
    } catch (cause) {
      setError((cause as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="close" onClick={onClose} aria-label="Fechar">
          <Icon name="close" size={22} />
        </button>
        <div className="brand-mark small">TT</div>
        <span className="eyebrow">Sua cidade, mais conectada</span>
        <h2 id="auth-title">{mode === "login" ? "Entre no TrashTime" : "Crie sua conta"}</h2>
        <p>
          {mode === "login"
            ? "Acesse seu endereço e acompanhe seus relatos."
            : "O cadastro cria uma conta de cidadão em Belém."}
        </p>
        <form onSubmit={submit} className="stack">
          {mode === "register" && (
            <label>
              Nome completo
              <input name="name" required minLength={2} autoComplete="name" />
            </label>
          )}
          <label>
            E-mail
            <input name="email" required type="email" autoComplete="email" />
          </label>
          <label>
            Senha
            <input
              name="password"
              required
              type="password"
              minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </label>
          {error && (
            <p className="feedback error" role="alert">
              {error}
            </p>
          )}
          <button className="button primary full" disabled={busy}>
            {busy ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}
          </button>
        </form>
        <button
          className="text-button"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login")
            setError("")
          }}
        >
          {mode === "login" ? "Ainda não tem conta? Cadastre-se" : "Já tem conta? Entre"}
        </button>
      </div>
    </div>
  )
}

function AddressPage({
  token,
  address,
  onSaved,
}: {
  token: string
  address: Address | null
  onSaved: (address: Address) => void
}) {
  const [form, setForm] = useState<Address>(address || emptyAddress)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  useEffect(() => setForm(address || emptyAddress), [address])
  function field(key: keyof Address, value: string) {
    setForm((current) => ({ ...current, [key]: value, latitude: null, longitude: null }))
  }
  async function searchCep() {
    setBusy(true)
    setMessage("")
    try {
      const found = await lookupCep(form.postalCode)
      setForm((current) => ({ ...current, ...found, latitude: null, longitude: null }))
    } catch (cause) {
      setMessage((cause as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage("")
    try {
      const coordinates =
        form.latitude != null && form.longitude != null
          ? { latitude: form.latitude, longitude: form.longitude }
          : await geocode(form).catch(() => null)
      if (!coordinates) {
        setMessage(
          "Não encontramos o número da sua casa. Toque no mapa abaixo para marcar sua residência e depois clique em Salvar endereço.",
        )
        return
      }
      const saved = await api<Address>("/users/me/address", {
        method: "PUT",
        token,
        body: {
          ...form,
          latitude: coordinates?.latitude ?? null,
          longitude: coordinates?.longitude ?? null,
          city: "Belém",
          state: "PA",
        },
      })
      onSaved(saved)
      setMessage(
        coordinates
          ? "Endereço salvo e localizado no mapa."
          : "Endereço salvo. A localização exata não foi encontrada no mapa.",
      )
    } catch (cause) {
      setMessage((cause as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="content narrow">
      <SectionTitle
        eyebrow="Seu ponto de referência"
        title="Meu endereço"
        description="A consulta usa seu CEP para encontrar rua e bairro em Belém. O número ajuda a localizar sua casa no mapa."
      />
      <form className="panel form-grid" onSubmit={submit}>
        <div className="field-row">
          <label>
            CEP
            <input
              value={form.postalCode}
              onChange={(e) => field("postalCode", e.target.value)}
              inputMode="numeric"
              required
              placeholder="66055-100"
            />
          </label>
          <button
            type="button"
            className="button secondary align-end"
            onClick={searchCep}
            disabled={busy}
          >
            Buscar CEP
          </button>
        </div>
        <label>
          Rua
          <input value={form.street} onChange={(e) => field("street", e.target.value)} required />
        </label>
        <div className="field-row">
          <label>
            Número
            <input value={form.number} onChange={(e) => field("number", e.target.value)} required />
          </label>
          <label>
            Complemento
            <input
              value={form.complement || ""}
              onChange={(e) => field("complement", e.target.value)}
            />
          </label>
        </div>
        <div className="field-row">
          <label>
            Bairro
            <input
              value={form.neighborhood}
              onChange={(e) => field("neighborhood", e.target.value)}
              required
            />
          </label>
          <label>
            Cidade / UF
            <input value="Belém / PA" disabled />
          </label>
        </div>
        <section aria-label="Confirmar localização da residência">
          <p>Confirme sua residência no mapa. Você pode ampliar e tocar no ponto correto.</p>
          <div className="map-frame address-picker" style={{ height: 360, minHeight: 360 }}>
            <MapView
              trucks={[]}
              address={form}
              onPick={(latitude, longitude) => {
                setForm((current) => ({ ...current, latitude, longitude }))
                setMessage("Ponto selecionado. Clique em Salvar endereço para confirmar.")
              }}
            />
          </div>
        </section>
        <div className="form-actions">
          <p className="muted">
            Se o serviço de mapa não localizar o número, o endereço ainda poderá ser salvo.
          </p>
          <button className="button primary" disabled={busy}>
            {busy ? "Salvando..." : "Salvar endereço"}
          </button>
        </div>
        {message && (
          <p className="feedback" role="status">
            {message}
          </p>
        )}
      </form>
    </div>
  )
}

function ReportsPage({ token, address }: { token: string; address: Address | null }) {
  const [items, setItems] = useState<Report[]>([])
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void api<Report[]>("/reports/mine", { token })
      .then(setItems)
      .catch((error) => setMessage(error.message))
  }, [token])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage("")
    const element = event.currentTarget
    const form = new FormData(element)
    try {
      const item = await api<Report>("/reports", {
        method: "POST",
        token,
        body: {
          requestId: crypto.randomUUID(),
          type: form.get("type"),
          region: form.get("region"),
          location: form.get("location"),
          description: form.get("description"),
        },
      })
      setItems((current) => [item, ...current])
      setMessage(`Relato enviado. Protocolo: ${item.protocol}`)
      element.reset()
    } catch (cause) {
      setMessage((cause as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="content">
      <SectionTitle
        eyebrow="Participe da cidade"
        title="Relatar um problema"
        description="Se houver um problema com a coleta, registre aqui e acompanhe o status pelo protocolo."
      />
      <div className="two-column">
        <form className="panel form-grid" onSubmit={submit}>
          <label>
            Tipo de problema
            <select name="type" required>
              {Object.entries(reportTypes).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Bairro
            <input name="region" required defaultValue={address?.neighborhood || ""} />
          </label>
          <label>
            Local do problema
            <input
              name="location"
              required
              defaultValue={address ? `${address.street}, ${address.number}` : ""}
            />
          </label>
          <label>
            Descrição
            <textarea
              name="description"
              minLength={10}
              rows={5}
              required
              placeholder="Conte o que aconteceu..."
            />
          </label>
          <button className="button primary" disabled={busy}>
            {busy ? "Enviando..." : "Enviar relato"}
          </button>
          {message && (
            <p className="feedback" role="status">
              {message}
            </p>
          )}
          <p className="muted">
            Os relatos são registrados no TrashTime. Ainda não há encaminhamento automático à
            prefeitura.
          </p>
        </form>
        <div>
          <h3>Meus relatos</h3>
          {items.length ? (
            <div className="card-list">
              {items.map((item) => (
                <article className="panel report-card" key={item.id}>
                  <div className="row-between">
                    <strong>{reportTypes[item.type] || item.type}</strong>
                    <span className={`badge ${item.status}`}>{reportStatuses[item.status]}</span>
                  </div>
                  <p>{item.description}</p>
                  <small>
                    {item.region} · Protocolo {item.protocol}
                  </small>
                </article>
              ))}
            </div>
          ) : (
            <Empty>Você ainda não registrou relatos.</Empty>
          )}
        </div>
      </div>
    </div>
  )
}

function AdminPage({ token }: { token: string }) {
  const [users, setUsers] = useState<User[]>([])
  const [trucks, setTrucks] = useState<Truck[]>([])
  const [routes, setRoutes] = useState<Route[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [message, setMessage] = useState("")
  const [selectedRoute, setSelectedRoute] = useState("")
  async function refresh() {
    try {
      const [u, t, r, p] = await Promise.all([
        api<User[]>("/users", { token }),
        api<Truck[]>("/trucks", { token }),
        api<Route[]>("/routes/manage", { token }),
        api<Report[]>("/reports", { token }),
      ])
      setUsers(u)
      setTrucks(t)
      setRoutes(r)
      setReports(p)
    } catch (cause) {
      setMessage((cause as Error).message)
    }
  }
  useEffect(() => {
    void refresh()
  }, [token])
  async function action(run: () => Promise<unknown>, success: string) {
    try {
      await run()
      setMessage(success)
      await refresh()
      return true
    } catch (cause) {
      setMessage((cause as Error).message)
      return false
    }
  }
  function submit(
    event: FormEvent<HTMLFormElement>,
    run: (form: FormData) => Promise<unknown>,
    success: string,
  ) {
    event.preventDefault()
    const element = event.currentTarget
    void action(() => run(new FormData(element)), success).then((saved) => {
      if (saved) element.reset()
    })
  }
  return (
    <div className="content admin-content">
      <SectionTitle
        eyebrow="Painel de gestão"
        title="Operação da coleta"
        description="Cadastre a frota, organize os bairros de Belém e acompanhe os relatos."
      />
      {message && (
        <p className="feedback admin-message" role="status">
          {message}
        </p>
      )}
      <div className="metrics">
        <div className="metric">
          <b>{trucks.length}</b>
          <span>Caminhões</span>
        </div>
        <div className="metric">
          <b>{routes.filter((route) => route.active).length}</b>
          <span>Rotas ativas</span>
        </div>
        <div className="metric">
          <b>{users.filter((user) => user.role === "driver").length}</b>
          <span>Motoristas</span>
        </div>
        <div className="metric">
          <b>{reports.filter((report) => report.status === "open").length}</b>
          <span>Relatos abertos</span>
        </div>
      </div>
      <div className="admin-grid">
        <section className="panel">
          <h3>Frota</h3>
          <form
            className="inline-form"
            onSubmit={(e) =>
              submit(
                e,
                (f) =>
                  api("/trucks", {
                    method: "POST",
                    token,
                    body: { code: f.get("code"), name: f.get("name") },
                  }),
                "Caminhão cadastrado.",
              )
            }
          >
            <input name="code" placeholder="Código: CT-01" required />
            <input name="name" placeholder="Nome do caminhão" required />
            <button className="button primary">Adicionar</button>
          </form>
          <div className="manage-list">
            {trucks.map((truck) => (
              <div className="manage-item" key={truck.id}>
                <div>
                  <strong>{truck.code}</strong>
                  <span>
                    {truck.name} · {truck.active ? "Ativo" : "Inativo"}
                  </span>
                </div>
                <div className="manage-controls">
                  <select
                    aria-label={`Motorista de ${truck.code}`}
                    value={truck.assignedDriverId || ""}
                    onChange={(e) =>
                      void action(
                        () =>
                          api(`/trucks/${truck.id}/driver`, {
                            method: "PATCH",
                            token,
                            body: { driverId: e.target.value || null },
                          }),
                        "Motorista atualizado.",
                      )
                    }
                  >
                    <option value="">Sem motorista</option>
                    {users
                      .filter((user) => user.role === "driver")
                      .map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name}
                        </option>
                      ))}
                  </select>
                  <button
                    className="text-button"
                    onClick={() =>
                      void action(
                        () =>
                          api(`/trucks/${truck.id}`, {
                            method: "PATCH",
                            token,
                            body: { active: !truck.active },
                          }),
                        "Caminhão atualizado.",
                      )
                    }
                  >
                    {truck.active ? "Desativar" : "Ativar"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <h3>Equipe</h3>
          <p className="muted">Cidadãos cadastrados podem ser promovidos a motoristas.</p>
          <div className="manage-list">
            {users.map((user) => (
              <div className="manage-item" key={user.id}>
                <div>
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                </div>
                <button
                  className="text-button"
                  onClick={() =>
                    void action(
                      () =>
                        api(`/users/${user.id}/role`, {
                          method: "PATCH",
                          token,
                          body: { role: user.role === "driver" ? "citizen" : "driver" },
                        }),
                      "Perfil atualizado.",
                    )
                  }
                >
                  {user.role === "driver" ? "Remover motorista" : "Tornar motorista"}
                </button>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <h3>Rotas de Belém</h3>
          <form
            className="form-grid"
            onSubmit={(e) =>
              submit(
                e,
                (f) =>
                  api("/routes", {
                    method: "POST",
                    token,
                    body: {
                      name: f.get("name"),
                      region: f.get("region"),
                      description: f.get("description") || undefined,
                      truckId: f.get("truckId") || null,
                    },
                  }),
                "Rota criada.",
              )
            }
          >
            <div className="field-row">
              <input name="name" placeholder="Nome da rota" required />
              <input name="region" placeholder="Bairro" required />
            </div>
            <input name="description" placeholder="Descrição (opcional)" />
            <select name="truckId">
              <option value="">Sem caminhão definido</option>
              {trucks
                .filter((truck) => truck.active)
                .map((truck) => (
                  <option key={truck.id} value={truck.id}>
                    {truck.code} · {truck.name}
                  </option>
                ))}
            </select>
            <button className="button primary">Criar rota</button>
          </form>
          <div className="manage-list">
            {routes.map((route) => (
              <div className="manage-item" key={route.id}>
                <div>
                  <strong>{route.name}</strong>
                  <span>
                    {route.region} · {route.schedules.length} dia(s) ·{" "}
                    {route.active ? "Ativa" : "Inativa"}
                  </span>
                </div>
                <button
                  className="text-button"
                  onClick={() =>
                    void action(
                      () =>
                        api(`/routes/${route.id}`, {
                          method: "PATCH",
                          token,
                          body: { active: !route.active },
                        }),
                      "Rota atualizada.",
                    )
                  }
                >
                  {route.active ? "Desativar" : "Ativar"}
                </button>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <h3>Agenda e paradas</h3>
          <label>
            Rota
            <select value={selectedRoute} onChange={(e) => setSelectedRoute(e.target.value)}>
              <option value="">Escolha uma rota</option>
              {routes.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.name} · {route.region}
                </option>
              ))}
            </select>
          </label>
          {selectedRoute && (
            <>
              <form
                className="form-grid form-subsection"
                onSubmit={(e) =>
                  submit(
                    e,
                    (f) =>
                      api(`/routes/${selectedRoute}/schedules`, {
                        method: "POST",
                        token,
                        body: {
                          weekday: Number(f.get("weekday")),
                          startTime: f.get("startTime"),
                          endTime: f.get("endTime"),
                        },
                      }),
                    "Dia de coleta adicionado.",
                  )
                }
              >
                <h4>Novo dia de coleta</h4>
                <div className="field-row">
                  <select name="weekday">
                    {weekdays.slice(1).map((day, index) => (
                      <option key={day} value={index + 1}>
                        {day}
                      </option>
                    ))}
                  </select>
                  <input type="time" name="startTime" defaultValue="08:00" required />
                  <input type="time" name="endTime" defaultValue="10:00" required />
                </div>
                <button className="button secondary">Adicionar dia</button>
              </form>
              <form
                className="form-grid form-subsection"
                onSubmit={(e) =>
                  submit(
                    e,
                    (f) =>
                      api(`/routes/${selectedRoute}/stops`, {
                        method: "POST",
                        token,
                        body: {
                          order: Number(f.get("order")),
                          name: f.get("name"),
                          address: f.get("address"),
                        },
                      }),
                    "Parada adicionada.",
                  )
                }
              >
                <h4>Nova parada</h4>
                <div className="field-row">
                  <input name="order" type="number" min="1" placeholder="Ordem" required />
                  <input name="name" placeholder="Nome da parada" required />
                </div>
                <input name="address" placeholder="Endereço" required />
                <button className="button secondary">Adicionar parada</button>
              </form>
              <div className="manage-list">
                {routes
                  .find((route) => route.id === selectedRoute)
                  ?.schedules.map((schedule) => (
                    <div className="manage-item" key={schedule.id}>
                      <span>
                        {weekdays[schedule.weekday]} · {schedule.startTime} às {schedule.endTime}
                      </span>
                      <button
                        className="text-button"
                        onClick={() =>
                          void action(
                            () =>
                              api(`/routes/${selectedRoute}/schedules/${schedule.id}`, {
                                method: "DELETE",
                                token,
                              }),
                            "Dia removido.",
                          )
                        }
                      >
                        Remover
                      </button>
                    </div>
                  ))}
                {routes
                  .find((route) => route.id === selectedRoute)
                  ?.stops.map((stop) => (
                    <div className="manage-item" key={stop.id}>
                      <span>
                        {stop.order}. {stop.name} · {stop.address}
                      </span>
                      <button
                        className="text-button"
                        onClick={() =>
                          void action(
                            () =>
                              api(`/routes/${selectedRoute}/stops/${stop.id}`, {
                                method: "DELETE",
                                token,
                              }),
                            "Parada removida.",
                          )
                        }
                      >
                        Remover
                      </button>
                    </div>
                  ))}
              </div>
            </>
          )}
        </section>
        <section className="panel full-span">
          <h3>Relatos dos cidadãos</h3>
          {reports.length ? (
            <div className="manage-list">
              {reports.map((report) => (
                <div className="manage-item" key={report.id}>
                  <div>
                    <strong>
                      {reportTypes[report.type] || report.type} · {report.region}
                    </strong>
                    <span>
                      {report.description} · Protocolo {report.protocol}
                    </span>
                  </div>
                  <select
                    aria-label={`Status do relato ${report.protocol}`}
                    value={report.status}
                    onChange={(e) =>
                      void action(
                        () =>
                          api(`/reports/${report.id}/status`, {
                            method: "PATCH",
                            token,
                            body: { status: e.target.value },
                          }),
                        "Status atualizado.",
                      )
                    }
                  >
                    {Object.entries(reportStatuses).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          ) : (
            <Empty>Nenhum relato recebido ainda.</Empty>
          )}
        </section>
      </div>
    </div>
  )
}

export function App() {
  const [session, setSession] = useState<Session | null>(readSession)
  const [page, setPage] = useState<Page>("map")
  const [authOpen, setAuthOpen] = useState(false)
  const [routes, setRoutes] = useState<Route[]>([])
  const [routeSearch, setRouteSearch] = useState("")
  const [trucks, setTrucks] = useState<Tracking[]>([])
  const [address, setAddress] = useState<Address | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    void api<Route[]>("/routes")
      .then(setRoutes)
      .catch((cause) => setError(cause.message))
    void api<Tracking[]>("/tracking/active")
      .then(setTrucks)
      .catch((cause) => setError(cause.message))
    const source = new EventSource(`${API_URL}/tracking/stream`)
    source.addEventListener("trucks", (event) => {
      try {
        setTrucks(JSON.parse((event as MessageEvent).data))
      } catch {
        /* aguarda o próximo evento */
      }
    })
    return () => source.close()
  }, [])
  useEffect(() => {
    if (session?.user.role !== "citizen") {
      setAddress(null)
      return
    }
    void api<Address | null>("/users/me/address", { token: session.token })
      .then((saved) => {
        setAddress(saved)
        if (!saved) setPage("address")
      })
      .catch(() => {
        saveSession(null)
        setSession(null)
      })
  }, [session])
  function login(value: Session) {
    saveSession(value)
    setSession(value)
    setAuthOpen(false)
    setPage(value.user.role === "admin" ? "manage" : "map")
  }
  function logout() {
    saveSession(null)
    setSession(null)
    setAddress(null)
    setPage("map")
  }
  function navigate(target: Page) {
    if ((target === "address" || target === "reports") && session?.user.role !== "citizen") {
      setAuthOpen(true)
      return
    }
    setPage(target)
  }
  const activeCount = trucks.length
  const homeRegion = address?.neighborhood
  const homeRoutes = homeRegion
    ? routes.filter(
        (route) =>
          route.region.toLocaleLowerCase("pt-BR") === homeRegion.toLocaleLowerCase("pt-BR"),
      )
    : []
  const filteredRoutes = routes.filter((route) =>
    `${route.name} ${route.region}`
      .toLocaleLowerCase("pt-BR")
      .includes(routeSearch.toLocaleLowerCase("pt-BR")),
  )
  return (
    <div className={`site-shell ${session?.user.role === "citizen" ? "citizen-app" : ""}`}>
      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand" onClick={() => setPage("map")} aria-label="TrashTime, início">
            <span className="brand-mark">TT</span>
            <span>
              <strong>TrashTime</strong>
              <small>BELÉM · PARÁ</small>
            </span>
          </button>
          <nav className="nav" aria-label="Principal">
            <button className={page === "map" ? "active" : ""} onClick={() => navigate("map")}>
              Mapa
            </button>
            <button
              className={page === "routes" ? "active" : ""}
              onClick={() => navigate("routes")}
            >
              <span className="label-long">Rotas e horários</span>
              <span className="label-short">Horários</span>
            </button>
            {(!session || session.user.role === "citizen") && (
              <>
                <button
                  className={page === "address" ? "active" : ""}
                  onClick={() => navigate("address")}
                >
                  <span className="label-long">Meu endereço</span>
                  <span className="label-short">Endereço</span>
                </button>
                <button
                  className={page === "reports" ? "active" : ""}
                  onClick={() => navigate("reports")}
                >
                  Relatos
                </button>
              </>
            )}
            {session?.user.role === "admin" && (
              <button
                className={page === "manage" ? "active" : ""}
                onClick={() => navigate("manage")}
              >
                Gestão
              </button>
            )}
          </nav>
          <div className="account">
            {session ? (
              <>
                <span className="account-name">{session.user.name}</span>
                <button className="button outline" onClick={logout}>
                  Sair
                </button>
              </>
            ) : (
              <button className="button outline" onClick={() => setAuthOpen(true)}>
                Entrar
              </button>
            )}
          </div>
        </div>
      </header>
      {page === "map" && session?.user.role === "citizen" && (
        <CitizenHome
          address={address}
          routes={routes}
          trucks={trucks}
          onCalendar={() => setPage("routes")}
          onAddress={() => setPage("address")}
          userName={session?.user.name}
        />
      )}
      {page === "map" && session?.user.role !== "citizen" && (
        <main>
          <div className="hero">
            <div className="hero-copy">
              <span className="hero-tag">
                <span className="pulse" /> ACOMPANHAMENTO DA COLETA
              </span>
              <h1>
                Belém mais limpa
                <br />
                <em>começa por aqui.</em>
              </h1>
              <p>
                Encontre os dias de coleta do seu bairro e acompanhe caminhões em operação perto de
                você.
              </p>
              <div className="hero-actions">
                <button className="button accent" onClick={() => navigate("routes")}>
                  Ver rotas e horários
                </button>
                <button className="button ghost" onClick={() => navigate("address")}>
                  Cadastrar endereço
                </button>
              </div>
            </div>
            <div className="hero-detail">
              <span>ÁREA ATENDIDA</span>
              <strong>Belém, PA</strong>
              <small>Informações cadastradas pela gestão do TrashTime</small>
            </div>
          </div>
          <div className="content map-layout">
            <div className="map-heading">
              <div>
                <span className="eyebrow">Pelo mapa</span>
                <h2>Coleta em movimento</h2>
                <p>Posições enviadas nos últimos 5 minutos.</p>
              </div>
              <div className="live-pill">
                <span className="pulse" /> {activeCount}{" "}
                {activeCount === 1 ? "caminhão em operação" : "caminhões em operação"}
              </div>
            </div>
            {error && (
              <p className="feedback error" role="alert">
                {error}
              </p>
            )}
            <div className="map-grid">
              <div className="map-frame">
                <MapView trucks={trucks} address={address} />
                <div className="map-watermark">Dados de mapa © OpenStreetMap</div>
              </div>
              <aside className="map-sidebar">
                <div className="sidebar-heading">
                  <span className="eyebrow">Acompanhe</span>
                  <h3>Agora em Belém</h3>
                </div>
                {trucks.length ? (
                  <div className="truck-list">
                    {trucks.map((item) => (
                      <article className="truck-card" key={item.id}>
                        <span className="truck-icon">
                          <Icon name="truck" size={18} />
                        </span>
                        <div>
                          <strong>
                            {item.truck.code} · {item.truck.name}
                          </strong>
                          <small>{item.route?.region || "Rota não informada"}</small>
                          <small>
                            Última posição:{" "}
                            {new Date(item.positions[0].recordedAt).toLocaleTimeString("pt-BR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </small>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <Empty>
                    Nenhum caminhão com posição recente. Quando um motorista iniciar o rastreamento,
                    ele aparecerá aqui.
                  </Empty>
                )}
                <div className="sidebar-note">
                  <strong>Seu bairro</strong>
                  <p>
                    {address
                      ? `${address.neighborhood} · ${address.street}, ${address.number}`
                      : "Cadastre seu endereço para ver as informações do seu bairro."}
                  </p>
                  {homeRoutes.length > 0 && (
                    <small>{homeRoutes.length} rota(s) cadastrada(s) para sua região</small>
                  )}
                  <button className="text-button" onClick={() => navigate("address")}>
                    {address ? "Editar endereço" : "Cadastrar endereço"}
                  </button>
                </div>
              </aside>
            </div>
          </div>
        </main>
      )}
      {page === "routes" && session?.user.role === "citizen" && (
        <CitizenCalendar address={address} routes={routes} onAddress={() => setPage("address")} />
      )}
      {page === "routes" && session?.user.role !== "citizen" && (
        <main className="content">
          <SectionTitle
            eyebrow="Planeje sua semana"
            title="Rotas e horários"
            description="Consulte as rotas cadastradas para os bairros de Belém. Os horários são informados pela gestão do TrashTime."
          />
          <div className="route-toolbar">
            <span>
              {routes.length} {routes.length === 1 ? "rota ativa" : "rotas ativas"}
            </span>
            <input
              aria-label="Buscar bairro"
              placeholder="Buscar por bairro ou rota"
              value={routeSearch}
              onChange={(e) => setRouteSearch(e.target.value)}
            />
          </div>
          {routes.length ? (
            <div className="route-grid">
              {filteredRoutes.map((route) => (
                <article className="panel route-card" key={route.id}>
                  <div className="row-between">
                    <span className="eyebrow">{route.region}</span>
                    <span className="route-icon">
                      <Icon name="route" size={20} />
                    </span>
                  </div>
                  <h3>{route.name}</h3>
                  <p>{route.description || "Rota de coleta cadastrada para esta região."}</p>
                  <div className="route-divider" />
                  <strong>Dias de coleta</strong>
                  {route.schedules.length ? (
                    <div className="schedule-list">
                      {route.schedules.map((schedule) => (
                        <span key={schedule.id}>
                          {weekdays[schedule.weekday]} · {schedule.startTime}–{schedule.endTime}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="muted">Horários ainda não cadastrados.</span>
                  )}
                  <div className="route-divider" />
                  <small>
                    {route.stops.length}{" "}
                    {route.stops.length === 1 ? "parada cadastrada" : "paradas cadastradas"}
                    {route.truck ? ` · ${route.truck.code}` : ""}
                  </small>
                </article>
              ))}
            </div>
          ) : (
            <Empty>A gestão ainda não cadastrou rotas de coleta.</Empty>
          )}
        </main>
      )}
      {page === "address" &&
        (session?.user.role === "citizen" ? (
          <AddressPage
            token={session.token}
            address={address}
            onSaved={(saved) => {
              setAddress(saved)
              setPage("map")
            }}
          />
        ) : (
          <div className="content">
            <Empty>Entre com sua conta de cidadão para salvar o endereço.</Empty>
          </div>
        ))}
      {page === "reports" &&
        (session?.user.role === "citizen" ? (
          <ReportsPage token={session.token} address={address} />
        ) : (
          <div className="content">
            <Empty>Entre com sua conta de cidadão para registrar relatos.</Empty>
          </div>
        ))}
      {page === "manage" && session?.user.role === "admin" && <AdminPage token={session.token} />}
      {session?.user.role === "citizen" && (
        <nav className="bottom-tabs" aria-label="Navegação do aplicativo">
          {(
            [
              { id: "map", icon: "map", label: "Mapa" },
              { id: "routes", icon: "calendar", label: "Calendário" },
              { id: "reports", icon: "report", label: "Relatos" },
              { id: "address", icon: "settings", label: "Configurações" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              className={page === tab.id ? "active" : ""}
              onClick={() => setPage(tab.id)}
            >
              <Icon name={tab.icon} size={24} />
              {tab.label}
            </button>
          ))}
        </nav>
      )}
      <footer>
        <div className="content footer-inner">
          <div className="brand footer-brand">
            <span className="brand-mark">TT</span>
            <span>
              <strong>TrashTime</strong>
              <small>BELÉM · PARÁ</small>
            </span>
          </div>
          <p>Informação para uma Belém mais limpa.</p>
          <small>Protótipo independente. Dados de coleta cadastrados pela gestão do projeto.</small>
        </div>
      </footer>
      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onLogin={login} />}
    </div>
  )
}
