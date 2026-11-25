import { MapView } from "./MapView"
import { Icon } from "./Icon"
import type { Address, Route, Tracking } from "../lib/api"

export function CitizenHome({
  address,
  routes,
  trucks,
  onCalendar,
  onAddress,
  userName,
}: {
  address: Address | null
  routes: Route[]
  trucks: Tracking[]
  onCalendar: () => void
  onAddress: () => void
  userName?: string
}) {
  const firstName = userName?.trim().split(/\s+/)[0]
  const localRoutes = routes.filter(
    (route) =>
      route.region.localeCompare(address?.neighborhood || "", "pt-BR", { sensitivity: "base" }) ===
      0,
  )
  const today = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Belem" }))
  const upcoming = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(today)
    date.setDate(date.getDate() + offset)
    return localRoutes.flatMap((route) =>
      route.schedules
        .filter(
          (day) =>
            day.active &&
            day.weekday === (date.getDay() || 7) &&
            (offset > 0 ||
              day.endTime >
                `${String(today.getHours()).padStart(2, "0")}:${String(today.getMinutes()).padStart(2, "0")}`),
        )
        .map((day) => ({ date, offset, day, route })),
    )
  })
    .flat()
    .sort((a, b) => a.offset - b.offset || a.day.startTime.localeCompare(b.day.startTime))
    .slice(0, 3)
  const next = upcoming[0]
  return (
    <main className="citizen-home">
      <header className="citizen-page-heading">
        {firstName && <span className="citizen-hello">Olá, {firstName}</span>}
        <h1>Coleta de lixo</h1>
        <button className="location-chip" onClick={onAddress}>
          <Icon name="map" size={14} />
          {address
            ? `${address.neighborhood} · CEP ${address.postalCode.replace(/^(\d{5})(\d{3})$/, "$1-$2")}`
            : "Cadastre seu endereço"}
        </button>
      </header>
      <div className="citizen-stats">
        <article>
          <span className="stat-symbol">
            <Icon name="truck" size={20} />
          </span>
          <div>
            <small>Caminhões em rota</small>
            <strong>{trucks.length}</strong>
            <small>ao vivo agora</small>
          </div>
        </article>
        <article>
          <span className="stat-symbol">
            <Icon name="calendar" size={20} />
          </span>
          <div>
            <small>Próxima coleta</small>
            <strong>
              {next
                ? next.offset === 0
                  ? "Hoje"
                  : next.date.toLocaleDateString("pt-BR", { weekday: "short" })
                : "Sem agenda"}
            </strong>
            <small>
              {next ? `${next.day.startTime} – ${next.day.endTime}` : "para seu bairro"}
            </small>
          </div>
        </article>
      </div>
      <div className="citizen-map map-frame">
        <MapView trucks={trucks} address={address} />
        <div className="map-key">
          <span>
            <i className="key-truck">
              <Icon name="truck" size={12} />
            </i>
            Caminhão
          </span>
          <span>
            <i className="key-address" />
            Seu endereço
          </span>
        </div>
      </div>
      <div className="citizen-body">
        <section className="citizen-tracking" aria-label="Acompanhamento dos caminhões">
          <button className="home-address" onClick={onAddress}>
            <strong>
              {address?.street ? `${address.street}, ${address.number}` : "Cadastre seu endereço"}
            </strong>
            <small>{address?.neighborhood || "Belém do Pará"} · editar endereço</small>
          </button>
          {address && address.latitude == null && (
            <p className="feedback">
              Endereço salvo, mas o mapa não encontrou suas coordenadas. Confira a rua e o número
              nas configurações.
            </p>
          )}
          {trucks.length ? (
            trucks.map((truck) => (
              <article className="citizen-truck" key={truck.id}>
                <span className="stat-symbol">
                  <Icon name="truck" size={20} />
                </span>
                <div>
                  <strong>
                    {truck.truck.name} · {truck.truck.code}
                  </strong>
                  <small>{truck.route?.region || "Rota não informada"}</small>
                  <small>
                    Posição recebida às{" "}
                    {new Date(truck.positions[0].recordedAt).toLocaleTimeString("pt-BR", {
                      timeZone: "America/Belem",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </small>
                </div>
                <span className="badge">Em rota</span>
              </article>
            ))
          ) : (
            <div className="citizen-truck">
              <div>
                <strong>Aguardando caminhões</strong>
                <small>Os veículos aparecem quando a equipe compartilha a localização.</small>
              </div>
            </div>
          )}
        </section>
        <section className="citizen-collections">
          <div className="row-between collection-heading">
            <h3>Próximas coletas</h3>
            <button className="text-button" onClick={onCalendar}>
              Ver calendário
            </button>
          </div>
          {upcoming.length ? (
            upcoming.map(({ date, offset, day, route }) => (
              <article className="collection-item" key={`${date.toDateString()}-${day.id}`}>
                <div className="collection-date">
                  <small>
                    {offset === 0 ? "HOJE" : date.toLocaleDateString("pt-BR", { weekday: "short" })}
                  </small>
                  <strong>
                    {date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
                  </strong>
                </div>
                <div>
                  <strong>
                    {day.startTime} – {day.endTime}
                  </strong>
                  <small>{route.region} · seu bairro</small>
                </div>
              </article>
            ))
          ) : (
            <p className="empty">
              A gestão ainda não cadastrou horários de coleta para seu bairro.
            </p>
          )}
          <aside className="citizen-tip">
            <strong>Vamos deixar nossa cidade mais limpa</strong>
            <p>Separe seus resíduos e acompanhe os horários de coleta do seu bairro.</p>
          </aside>
        </section>
      </div>
    </main>
  )
}
