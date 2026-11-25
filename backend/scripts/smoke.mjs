import "dotenv/config"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { createServer } from "node:net"
import { hash } from "bcrypt"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../build/generated/prisma/client.js"

const database = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
})
const suffix = randomUUID().slice(0, 8)
const email = (role) => `smoke-${role}-${suffix}@example.test`
const ids = { users: [], truck: null, route: null, session: null }
const port = await new Promise((resolve, reject) => {
  const socket = createServer()
  socket.once("error", reject)
  socket.listen(0, "127.0.0.1", () => {
    const address = socket.address()
    socket.close(() => resolve(address.port))
  })
})
const baseUrl = `http://127.0.0.1:${port}`
const server = spawn(process.execPath, ["build/server.js"], {
  cwd: process.cwd(),
  env: { ...process.env, PORT: String(port) },
  stdio: ["ignore", "pipe", "pipe"],
})
let serverError = ""
server.stderr.on("data", (chunk) => {
  serverError += chunk.toString()
})

async function call(method, path, { token, body, status = 200 } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = response.status === 204 ? null : await response.json()
  assert.equal(
    response.status,
    status,
    `${method} ${path}: ${JSON.stringify(data)}`,
  )
  return data
}

try {
  let ready = false
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null)
      throw new Error(`Servidor encerrou: ${serverError}`)
    try {
      await call("GET", "/health")
      ready = true
      break
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 150))
    }
  }
  assert.ok(ready, `Servidor não iniciou: ${serverError}`)

  const password = `Smoke-${randomUUID()}!`
  const admin = await database.user.create({
    data: {
      name: "Admin Smoke",
      email: email("admin"),
      password: await hash(password, 10),
      role: "admin",
    },
  })
  ids.users.push(admin.id)
  const driver = await call("POST", "/users", {
    status: 201,
    body: { name: "Motorista Smoke", email: email("driver"), password },
  })
  ids.users.push(driver.id)
  const citizen = await call("POST", "/users", {
    status: 201,
    body: { name: "Cidadão Smoke", email: email("citizen"), password },
  })
  ids.users.push(citizen.id)

  const adminToken = (
    await call("POST", "/sessions", { body: { email: admin.email, password } })
  ).token
  const citizenToken = (
    await call("POST", "/sessions", {
      body: { email: citizen.email, password },
    })
  ).token
  await call("POST", "/trucks", {
    token: citizenToken,
    body: { code: `SM-${suffix}`, name: "Negado" },
    status: 403,
  })

  const address = await call("PUT", "/users/me/address", {
    token: citizenToken,
    body: {
      postalCode: "66055100",
      street: "Rua de Teste",
      number: "10",
      neighborhood: "Umarizal",
      city: "Belém",
      state: "PA",
    },
  })
  assert.equal(address.city, "Belém")
  assert.equal(
    (await call("GET", "/users/me/address", { token: citizenToken }))
      .postalCode,
    "66055100",
  )

  const report = await call("POST", "/reports", {
    token: citizenToken,
    status: 201,
    body: {
      requestId: randomUUID(),
      type: "missed_collection",
      region: "Umarizal",
      location: "Rua de Teste, 10",
      description: "A coleta não passou no horário informado.",
    },
  })
  assert.ok(report.protocol)
  assert.ok(
    (await call("GET", "/reports/mine", { token: citizenToken })).some(
      (item) => item.id === report.id,
    ),
  )
  await call("PATCH", `/reports/${report.id}/status`, {
    token: adminToken,
    body: { status: "in_progress" },
  })

  await call("PATCH", `/users/${driver.id}/role`, {
    token: adminToken,
    body: { role: "driver" },
  })
  const truck = await call("POST", "/trucks", {
    token: adminToken,
    status: 201,
    body: { code: `SM-${suffix}`, name: "Caminhão Smoke" },
  })
  ids.truck = truck.id
  await call("PATCH", `/trucks/${truck.id}/driver`, {
    token: adminToken,
    body: { driverId: driver.id },
  })
  const route = await call("POST", "/routes", {
    token: adminToken,
    status: 201,
    body: {
      name: `Rota Smoke ${suffix}`,
      region: "Umarizal",
      truckId: truck.id,
    },
  })
  ids.route = route.id
  await call("POST", `/routes/${route.id}/schedules`, {
    token: adminToken,
    status: 201,
    body: { weekday: 1, startTime: "08:00", endTime: "10:00" },
  })
  await call("POST", `/routes/${route.id}/stops`, {
    token: adminToken,
    status: 201,
    body: { order: 1, name: "Primeira parada", address: "Rua de Teste, 10" },
  })
  const publicRoutes = await call("GET", "/routes?region=Umarizal")
  assert.ok(
    publicRoutes.some(
      (item) =>
        item.id === route.id &&
        item.schedules.length === 1 &&
        item.stops.length === 1,
    ),
  )

  const driverToken = (
    await call("POST", "/sessions", { body: { email: driver.email, password } })
  ).token
  await call("GET", "/tracking/trucks", { status: 401 })
  await call("GET", "/tracking/trucks", { token: citizenToken, status: 403 })
  const assignedTrucks = await call("GET", "/tracking/trucks", { token: driverToken })
  assert.deepEqual(assignedTrucks.map((item) => item.id), [truck.id])
  assert.deepEqual(Object.keys(assignedTrucks[0]).sort(), ["code", "id", "name"])
  const session = await call("POST", "/tracking/start", {
    token: driverToken,
    status: 201,
    body: { truckId: truck.id, routeId: route.id },
  })
  ids.session = session.id
  assert.equal(
    (await call("GET", "/tracking/mine", { token: driverToken })).id,
    session.id,
  )
  await call("POST", `/tracking/${session.id}/positions`, {
    token: driverToken,
    status: 201,
    body: { latitude: -1.4558, longitude: -48.4902, accuracyM: 10 },
  })
  const active = await call("GET", "/tracking/active")
  assert.ok(
    active.some(
      (item) =>
        item.id === session.id && item.positions[0].latitude === -1.4558,
    ),
  )
  assert.ok(
    !Object.hasOwn(
      active.find((item) => item.id === session.id),
      "driverId",
    ),
  )

  const streamAbort = new AbortController()
  const stream = await fetch(`${baseUrl}/tracking/stream`, {
    signal: streamAbort.signal,
  })
  assert.equal(stream.status, 200)
  assert.match(stream.headers.get("content-type"), /text\/event-stream/)
  const firstEvent = new TextDecoder().decode(
    (await stream.body.getReader().read()).value,
  )
  assert.match(firstEvent, /event: trucks/)
  streamAbort.abort()

  await call("POST", `/tracking/${session.id}/stop`, {
    token: driverToken,
    status: 204,
  })
  assert.ok(
    !(await call("GET", "/tracking/active")).some(
      (item) => item.id === session.id,
    ),
  )
  console.log(
    "Smoke concluído: autenticação, permissões, endereço, relatos, rotas, agenda, GPS e stream.",
  )
} finally {
  server.kill()
  try {
    if (ids.session)
      await database.truckPosition.deleteMany({
        where: { sessionId: ids.session },
      })
    if (ids.session)
      await database.trackingSession.deleteMany({ where: { id: ids.session } })
    if (ids.route)
      await database.collectionRoute.deleteMany({ where: { id: ids.route } })
    if (ids.truck) await database.truck.deleteMany({ where: { id: ids.truck } })
    if (ids.users.length) {
      await database.report.deleteMany({
        where: { citizenId: { in: ids.users } },
      })
      await database.residentAddress.deleteMany({
        where: { userId: { in: ids.users } },
      })
      await database.user.deleteMany({ where: { id: { in: ids.users } } })
    }
  } finally {
    await database.$disconnect()
  }
}
