import { Router } from "express"
import { RoutesController } from "../controllers/routes-controller.ts"
import { ensureAuthenticated } from "../middlewares/ensure-authenticated.ts"
import { verifyUserAuthorization } from "../middlewares/verifyUserAuthorization.ts"

const routes = Router()
const routesController = new RoutesController()

routes.get(
  "/manage",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  routesController.manage,
)
routes.get("/", routesController.index)
routes.post(
  "/",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  routesController.create,
)
routes.patch(
  "/:routeId",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  routesController.update,
)
routes.post(
  "/:routeId/stops",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  routesController.addStop,
)
routes.patch(
  "/:routeId/stops/:stopId",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  routesController.updateStop,
)
routes.delete(
  "/:routeId/stops/:stopId",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  routesController.removeStop,
)
routes.post(
  "/:routeId/schedules",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  routesController.createSchedule,
)
routes.patch(
  "/:routeId/schedules/:scheduleId",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  routesController.updateSchedule,
)
routes.delete(
  "/:routeId/schedules/:scheduleId",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  routesController.removeSchedule,
)

export { routes }
