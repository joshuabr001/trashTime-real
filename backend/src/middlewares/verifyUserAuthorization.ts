import { type Request, type Response, type NextFunction } from "express"
import { AppError } from "../configs_and_utils/AppError.ts"

function verifyUserAuthorization(role: string[]) {
  return (request: Request, response: Response, next: NextFunction) => {
    if (!request.user) {
      throw new AppError("Não autenticado", 401)
    }

    if (!role.includes(request.user.role)) {
      throw new AppError("Sem permissão para acessar este recurso", 403)
    }

    return next()
  }
}

export { verifyUserAuthorization }
