import { Router } from "express"
import { SessionsController } from "../controllers/sessions-controller.ts"

const routes = Router()
const sessionsController = new SessionsController()

routes.post("/", sessionsController.create)

export { routes }
