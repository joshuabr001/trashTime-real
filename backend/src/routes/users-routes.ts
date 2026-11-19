import { Router } from "express"
import { UsersController } from "../controllers/users-controller.ts"
import { ensureAuthenticated } from "../middlewares/ensure-authenticated.ts"
import { verifyUserAuthorization } from "../middlewares/verifyUserAuthorization.ts"

const routes = Router()
const usersController = new UsersController()

routes.post("/", usersController.create)
routes.get("/me", ensureAuthenticated, usersController.show)
routes.get(
  "/me/address",
  ensureAuthenticated,
  verifyUserAuthorization(["citizen"]),
  usersController.getAddress,
)
routes.put(
  "/me/address",
  ensureAuthenticated,
  verifyUserAuthorization(["citizen"]),
  usersController.saveAddress,
)
routes.get(
  "/",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  usersController.index,
)
routes.patch(
  "/:userId/role",
  ensureAuthenticated,
  verifyUserAuthorization(["admin"]),
  usersController.updateRole,
)

export { routes }
