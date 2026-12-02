import { type Request, type Response, type NextFunction } from "express"
import { AppError } from "../configs_and_utils/AppError.ts"
import jwt from "jsonwebtoken"
import { authConfig } from "../configs_and_utils/auth.ts"

interface TokenPayload {
  role: string
  sub: string
}

function ensureAuthenticated(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  const [scheme, token] = request.headers.authorization?.split(" ") ?? []

  if (scheme !== "Bearer" || !token) {
    throw new AppError("Token não informado", 401)
  }

  let payload: TokenPayload
  try {
    payload = jwt.verify(token, authConfig.jwt.secret) as TokenPayload
  } catch {
    throw new AppError("Token inválido ou expirado", 401)
  }

  if (typeof payload.sub !== "string" || typeof payload.role !== "string") {
    throw new AppError("Token inválido", 401)
  }

  const { role, sub: user_id } = payload

  request.user = {
    id: user_id,
    role,
  }

  next()
}

export { ensureAuthenticated }
