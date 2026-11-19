import { Router } from "express"
import { TrucksController } from "../controllers/trucks-controller.ts"

const routes = Router()
const trucksController = new TrucksController()

routes.get("/", trucksController.index)
routes.post("/", trucksController.create)
routes.patch("/:truckId", trucksController.update)
routes.patch("/:truckId/driver", trucksController.assignDriver)

export { routes }
