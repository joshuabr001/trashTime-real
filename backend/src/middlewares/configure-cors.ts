import { type Request, type Response, type NextFunction } from "express"

const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173"

function configureCors(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  const origin = request.get("origin")
  response.vary("Origin")

  if (origin === frontendOrigin) {
    response.setHeader("Access-Control-Allow-Origin", frontendOrigin)
    response.setHeader(
      "Access-Control-Allow-Headers",
      "Authorization, Content-Type",
    )
    response.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    )
  }

  if (request.method === "OPTIONS") return response.sendStatus(204)
  return next()
}

export { configureCors }
