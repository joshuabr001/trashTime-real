import express from "express"
import { errorHandling } from "./middlewares/error-hanlding.ts"
import { routes } from "./routes/index.ts"

const PORT = Number(process.env.PORT ?? 3333)
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173"
const app = express()

app.use((request, response, next) => {
  const origin = request.get("origin")
  response.vary("Origin")
  if (origin === FRONTEND_ORIGIN) {
    response.setHeader("Access-Control-Allow-Origin", FRONTEND_ORIGIN)
    response.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type")
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
  }
  if (request.method === "OPTIONS") return response.sendStatus(204)
  return next()
})

app.use(express.json())
app.get("/health", (_request, response) => response.json({ status: "ok" }))

app.use(routes)

app.use(errorHandling)

app.listen(PORT, () => console.log(`Server rodando na porta ${PORT}`))
