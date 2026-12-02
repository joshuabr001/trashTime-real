import { type Request, type Response, type NextFunction } from "express"
import { AppError } from "../configs_and_utils/AppError.ts"
import { ZodError } from "zod"
import { Prisma } from "../generated/prisma/client.ts"

export function errorHandling(
  error: any,
  request: Request,
  response: Response,
  next: NextFunction,
) {
  if (error instanceof AppError) {
    return response.status(error.statusCode).json({ message: error.message })
  }

  if (error instanceof ZodError) {
    return response.status(400).json({
      message: "validation error",
      issues: error.format(),
    })
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    return response
      .status(409)
      .json({ message: "Já existe um registro com esses dados" })
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2025"
  ) {
    return response.status(404).json({ message: "Registro não encontrado" })
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2003"
  ) {
    return response
      .status(400)
      .json({ message: "Uma referência informada não existe" })
  }

  console.error(error)
  return response.status(500).json({ message: "Erro interno do servidor" })
}
