import { Icon } from "./Icon"
import { useState } from "react"
import type { Address, Route } from "../lib/api"

export function CitizenCalendar({
  address,
  routes,
  onAddress,
}: {
  address: Address | null
  routes: Route[]
  onAddress: () => void
}) {
  const [today] = useState(() => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Belem",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date())
    const part = (type: string) => Number(parts.find((value) => value.type === type)?.value)
    return new Date(part("year"), part("month") - 1, part("day"), 12)
  })
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1, 12))
  const [selected, setSelected] = useState(today)
  const localRoutes = routes.filter(
    (route) =>
      route.active &&
      route.region.localeCompare(address?.neighborhood || "", "pt-BR", { sensitivity: "base" }) ===
        0,
  )
  const collections = (date: Date) =>
    localRoutes
      .flatMap((route) =>
        route.schedules
          .filter((schedule) => schedule.active && schedule.weekday === (date.getDay() || 7))
          .map((schedule) => ({ route, schedule })),
      )
      .sort((a, b) => a.schedule.startTime.localeCompare(b.schedule.startTime))
  const days = Array.from(
    { length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() },
    (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1, 12),
  )
  const upcoming = Array.from({ length: 14 }, (_, offset) => {
    const date = new Date(today)
    date.setDate(date.getDate() + offset)
    return collections(date).map((item) => ({ ...item, date }))
  })
    .flat()
    .slice(0, 3)
  function changeMonth(offset: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1, 12)
    setMonth(next)
    setSelected(next)
  }
  return (
    <main className="citizen-calendar">
      <header className="citizen-page-heading">
        <h1>Calendário</h1>
        <p>
          {address
            ? `${address.neighborhood} · CEP ${address.postalCode}`
            : "Cadastre seu endereço para consultar as coletas"}
        </p>
      </header>
      <div className="calendar-layout">
        <section className="calendar-main" aria-label="Calendário mensal de coletas">
          <div className="calendar-intro">
            <h3>Agenda do seu bairro</h3>
            <p>
              Os dias destacados mostram os horários cadastrados pela gestão para{" "}
              {address?.neighborhood || "seu bairro"}.
            </p>
            <button className="button primary" onClick={onAddress}>
              Alterar endereço
            </button>
          </div>
          <div className="calendar-toolbar">
            <button aria-label="Mês anterior" onClick={() => changeMonth(-1)}>
              <Icon name="chevronLeft" size={20} />
            </button>
            <div aria-live="polite">
              <h2>{month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</h2>
              <small>
                {days.reduce((sum, date) => sum + collections(date).length, 0)} coletas programadas
              </small>
            </div>
            <button aria-label="Próximo mês" onClick={() => changeMonth(1)}>
              <Icon name="chevronRight" size={20} />
            </button>
          </div>
          <div className="calendar-weekdays" aria-hidden="true">
            {["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"].map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div className="calendar-days">
            {Array.from({ length: month.getDay() }, (_, index) => (
              <span key={`empty-${index}`} />
            ))}
            {days.map((date) => {
              const count = collections(date).length
              return (
                <button
                  key={date.getDate()}
                  className={`calendar-day ${count ? "has-collection" : ""} ${date.toDateString() === today.toDateString() ? "is-today" : ""}`}
                  aria-pressed={date.toDateString() === selected.toDateString()}
                  aria-label={`${date.toLocaleDateString("pt-BR", { dateStyle: "full" })}, ${count} coletas`}
                  onClick={() => setSelected(date)}
                >
                  <span>{date.getDate()}</span>
                  {count > 0 && <i aria-hidden="true" />}
                </button>
              )
            })}
          </div>
          <div className="calendar-legend">
            <span>
              <i /> Coleta programada
            </span>
            <span>
              <i className="today-ring" /> Hoje
            </span>
          </div>
        </section>
        <aside className="calendar-details">
          <section className="calendar-selected" aria-live="polite">
            <h3>
              {selected.toLocaleDateString("pt-BR", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </h3>
            <p>{address?.neighborhood || "Endereço não cadastrado"} · endereço da coleta</p>
            {collections(selected).length ? (
              collections(selected).map(({ route, schedule }) => (
                <div className="calendar-slot" key={`${route.id}-${schedule.id}`}>
                  <div>
                    <small>HORÁRIO</small>
                    <strong>
                      {schedule.startTime} – {schedule.endTime}
                    </strong>
                  </div>
                  <div>
                    <small>ROTA</small>
                    <strong>{route.name}</strong>
                  </div>
                </div>
              ))
            ) : (
              <p className="empty">Nenhuma coleta programada para este dia.</p>
            )}
          </section>
          <h3>Próximas datas</h3>
          {upcoming.length ? (
            upcoming.map(({ date, route, schedule }) => (
              <button
                className="collection-item calendar-upcoming"
                key={`${date.toDateString()}-${schedule.id}`}
                onClick={() => {
                  setSelected(date)
                  setMonth(new Date(date.getFullYear(), date.getMonth(), 1, 12))
                }}
              >
                <span className="collection-date">
                  <small>{date.toLocaleDateString("pt-BR", { weekday: "short" })}</small>
                  <strong>
                    {date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
                  </strong>
                </span>
                <span>
                  <strong>
                    {schedule.startTime} – {schedule.endTime}
                  </strong>
                  <small>{route.name}</small>
                </span>
              </button>
            ))
          ) : (
            <p className="empty">Ainda não há horários cadastrados para seu bairro.</p>
          )}
        </aside>
      </div>
    </main>
  )
}
