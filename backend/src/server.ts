import express from "express"
import { configureCors } from "./middlewares/configure-cors.ts"
import { errorHandling } from "./middlewares/error-hanlding.ts"
import { routes } from "./routes/index.ts"

const PORT = Number(process.env.PORT ?? 3333)
const app = express()

app.use(configureCors)
app.use(express.json())
app.get("/health", (_request, response) => response.json({ status: "ok" }))

app.use(routes)

app.use(errorHandling)

app.listen(PORT, () => console.log(`Server rodando na porta ${PORT}`))
