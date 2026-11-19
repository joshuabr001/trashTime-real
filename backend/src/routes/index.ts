import { Router } from "express"
import { ensureAuthenticated } from "../middlewares/ensure-authenticated.ts"
import { verifyUserAuthorization } from "../middlewares/verifyUserAuthorization.ts"
import { routes as usersRoutes } from "./users-routes.ts"
import { routes as sessionsRoutes } from "./sessions-routes.ts"
import { routes as trucksRoutes } from "./trucks-routes.ts"
import { routes as collectionRoutes } from "./collection-routes.ts"
import { routes as trackingRoutes } from "./tracking-routes.ts"
import { routes as reportsRoutes } from "./reports-routes.ts"

const routes = Router()

routes.use("/users", usersRoutes)
routes.use("/sessions", sessionsRoutes)
routes.use(
  "/trucks",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  trucksRoutes,
)
routes.use("/routes", collectionRoutes)
routes.use("/tracking", trackingRoutes)
routes.use("/reports", reportsRoutes)

export { routes }
