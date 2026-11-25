import { Router } from "express"
import { TrackingController } from "../controllers/tracking-controller.ts"
import { ensureAuthenticated } from "../middlewares/ensure-authenticated.ts"
import { verifyUserAuthorization } from "../middlewares/verifyUserAuthorization.ts"

const routes = Router()
const trackingController = new TrackingController()

routes.get("/active", trackingController.active)
routes.get("/stream", trackingController.stream)
routes.get(
  "/trucks",
  ensureAuthenticated,
  verifyUserAuthorization(["driver"]),
  trackingController.trucks,
)
routes.get(
  "/mine",
  ensureAuthenticated,
  verifyUserAuthorization(["driver"]),
  trackingController.mine,
)
routes.post(
  "/start",
  ensureAuthenticated,
  verifyUserAuthorization(["driver"]),
  trackingController.start,
)
routes.post(
  "/:sessionId/positions",
  ensureAuthenticated,
  verifyUserAuthorization(["driver"]),
  trackingController.addPosition,
)
routes.post(
  "/:sessionId/stop",
  ensureAuthenticated,
  verifyUserAuthorization(["driver"]),
  trackingController.stop,
)

export { routes }
