import { test, expect } from "@playwright/test"

test.beforeEach(async ({ page }) => {
  await page.route("http://localhost:3333/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === "/tracking/stream")
      return route.fulfill({
        contentType: "text/event-stream",
        body: "event: trucks\ndata: []\n\n",
      })
    let data: unknown = []
    if (path === "/users/me/address")
      data = route.request().method() === "PUT" ? route.request().postDataJSON() : null
    if (path === "/sessions")
      data = {
        token: "test-token",
        user: { id: "citizen", name: "Pessoa Teste", email: "teste@example.test", role: "citizen" },
      }
    if (path === "/users" && route.request().method() === "POST") data = { id: "citizen" }
    if (path === "/routes")
      data = [
        {
          id: "route",
          name: "Rota Umarizal",
          region: "Umarizal",
          active: true,
          description: null,
          truck: null,
          stops: [],
          schedules: [{ id: "schedule", weekday: 1, startTime: "08:00", endTime: "10:00" }],
        },
      ]
    await route.fulfill({ json: data })
  })
  await page.route("https://photon.komoot.io/**", (route) =>
    route.fulfill({ json: { features: [] } }),
  )
})

test("cidadão: login, agenda e endereço; layout móvel", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.goto("/")
  await expect(page.getByRole("heading", { name: /Belém mais limpa/ })).toBeVisible()
  await page.getByRole("button", { name: "Rotas e horários", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Rota Umarizal" })).toBeVisible()
  await page.getByRole("button", { name: "Entrar", exact: true }).click()
  await page.getByLabel("E-mail", { exact: true }).fill("teste@example.test")
  await page.getByLabel("Senha", { exact: true }).fill("senha-de-teste")
  await page.getByRole("dialog").getByRole("button", { name: "Entrar", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Meu endereço" })).toBeVisible()
  await page.getByLabel("CEP", { exact: true }).fill("66055100")
  await page.getByLabel("Rua", { exact: true }).fill("Rua de Teste")
  await page.getByLabel("Número", { exact: true }).fill("10")
  await page.getByLabel("Bairro", { exact: true }).fill("Umarizal")
  await page.locator(".address-picker .map-view").click({ position: { x: 160, y: 150 } })
  const saveRequest = page.waitForRequest(
    (request) => request.method() === "PUT" && request.url().endsWith("/users/me/address"),
  )
  await page.getByRole("button", { name: "Salvar endereço" }).click()
  const coordinates = (await saveRequest).postDataJSON()
  expect(Number.isFinite(coordinates.latitude)).toBeTruthy()
  expect(Number.isFinite(coordinates.longitude)).toBeTruthy()
  await expect(page.locator(".home-address")).toContainText("Rua de Teste, 10")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole("button", { name: "Mapa", exact: true }).click()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy()
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true })
  expect(errors).toEqual([])
})

test("gestão mantém formulário após erro de cadastro", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "trashtime-session",
      JSON.stringify({
        token: "test",
        user: { id: "admin", name: "Gestão", email: "admin@example.test", role: "admin" },
      }),
    ),
  )
  await page.route("http://localhost:3333/trucks", (route) =>
    route.fulfill({
      status: route.request().method() === "POST" ? 409 : 200,
      json: route.request().method() === "POST" ? { message: "Código já cadastrado" } : [],
    }),
  )
  await page.goto("/")
  await page.getByRole("button", { name: "Gestão", exact: true }).click()
  await page.getByPlaceholder("Código: CT-01").fill("CT-01")
  await page.getByPlaceholder("Nome do caminhão").fill("Caminhão teste")
  await page.getByRole("button", { name: "Adicionar", exact: true }).click()
  await expect(page.getByRole("status")).toContainText("Código já cadastrado")
  await expect(page.getByPlaceholder("Código: CT-01")).toHaveValue("CT-01")
})

test("cidadão: desktop em duas colunas e calendário por bairro", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-25T12:00:00-03:00"))
  await page.addInitScript(() =>
    localStorage.setItem(
      "trashtime-session",
      JSON.stringify({
        token: "test",
        user: { id: "citizen", name: "Pessoa Teste", role: "citizen" },
      }),
    ),
  )
  await page.route("http://localhost:3333/users/me/address", (route) =>
    route.fulfill({
      json: {
        postalCode: "66055100",
        street: "Rua de Teste",
        number: "10",
        neighborhood: "Umarizal",
        city: "Belém",
        state: "PA",
        latitude: -1.44,
        longitude: -48.48,
      },
    }),
  )
  await page.route("http://localhost:3333/routes", (route) =>
    route.fulfill({
      json: [
        {
          id: "local",
          name: "Rota Umarizal",
          region: "Umarizal",
          active: true,
          schedules: [
            { id: "wednesday", active: true, weekday: 3, startTime: "16:00", endTime: "18:00" },
          ],
        },
        {
          id: "other",
          name: "Rota Guamá",
          region: "Guamá",
          active: true,
          schedules: [
            { id: "other-day", active: true, weekday: 3, startTime: "07:00", endTime: "09:00" },
          ],
        },
      ],
    }),
  )
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto("/")
  await expect(page.locator(".home-address")).toContainText("Rua de Teste")
  const map = await page.locator(".citizen-map").boundingBox()
  const stats = await page.locator(".citizen-stats").boundingBox()
  expect(stats!.x).toBeGreaterThanOrEqual(map!.x + map!.width)
  await page.screenshot({ path: "test-results/desktop-map.png", fullPage: true })
  await page.getByRole("button", { name: "Calendário", exact: true }).click()
  await expect(page.getByRole("heading", { name: "novembro de 2026" })).toBeVisible()
  await expect(page.locator(".calendar-selected")).toContainText("16:00 – 18:00")
  await expect(page.locator(".calendar-selected")).not.toContainText("Rota Guamá")
  await page.getByRole("button", { name: /26 de novembro de 2026, 0 coletas/ }).click()
  await expect(page.locator(".calendar-selected")).toContainText("Nenhuma coleta programada")
  await page.getByRole("button", { name: "Próximo mês" }).click()
  await expect(page.getByRole("heading", { name: "dezembro de 2026" })).toBeVisible()
  await page.getByRole("button", { name: "Mês anterior" }).click()
  await page.getByRole("button", { name: /25 de novembro de 2026, 1 coletas/ }).click()
  await page.screenshot({ path: "test-results/desktop-calendar.png", fullPage: true })
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBeTruthy()
  }
})
