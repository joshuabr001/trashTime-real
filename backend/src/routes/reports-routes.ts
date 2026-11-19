import { Router } from "express"
import { ReportsController } from "../controllers/reports-controller.ts"
import { ensureAuthenticated } from "../middlewares/ensure-authenticated.ts"
import { verifyUserAuthorization } from "../middlewares/verifyUserAuthorization.ts"

const routes = Router()
const reportsController = new ReportsController()

routes.post(
  "/",
  ensureAuthenticated,
  verifyUserAuthorization(["citizen"]),
  reportsController.create,
)
routes.get(
  "/mine",
  ensureAuthenticated,
  verifyUserAuthorization(["citizen"]),
  reportsController.mine,
)
routes.get(
  "/",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  reportsController.index,
)
routes.patch(
  "/:reportId/status",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  reportsController.updateStatus,
)

export { routes }
