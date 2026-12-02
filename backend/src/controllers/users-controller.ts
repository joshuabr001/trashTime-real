import { hash } from "bcrypt"
import { type Request, type Response } from "express"
import { z } from "zod"
import { prisma } from "../database/prisma.ts"
import { serviceArea } from "../configs_and_utils/service-area.ts"
import { AppError } from "../configs_and_utils/AppError.ts"

class UsersController {
  async index(request: Request, response: Response) {
    const users = await prisma.user.findMany({
      where: { role: { not: "admin" } },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    })
    return response.json(users)
  }

  async create(request: Request, response: Response) {
    const bodySchema = z.object({
      name: z.string().trim().min(2).max(100),
      email: z.email().trim().toLowerCase(),
      password: z.string().min(8).max(72),
    })
    const { name, email, password } = bodySchema.parse(request.body)
    const existingUser = await prisma.user.findUnique({ where: { email } })
    if (existingUser) throw new AppError("E-mail já cadastrado", 409)

    const passwordHash = await hash(password, 12)
    const user = await prisma.user.create({
      data: { name, email, password: passwordHash, role: "citizen" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    })
    return response.status(201).json(user)
  }

  async show(request: Request, response: Response) {
    const user = await prisma.user.findUnique({
      where: { id: request.user!.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    })
    if (!user) throw new AppError("Usuário não encontrado", 404)
    return response.json(user)
  }

  async getAddress(request: Request, response: Response) {
    const address = await prisma.residentAddress.findUnique({
      where: { userId: request.user!.id },
    })
    return response.json(address)
  }

  async saveAddress(request: Request, response: Response) {
    const bodySchema = z.object({
      postalCode: z
        .string()
        .trim()
        .regex(/^\d{5}-?\d{3}$/),
      street: z.string().trim().min(2).max(150),
      number: z.string().trim().min(1).max(20),
      complement: z.string().trim().max(100).nullable().optional(),
      neighborhood: z.string().trim().min(2).max(100),
      city: z
        .string()
        .trim()
        .refine(
          (city) =>
            city
              .normalize("NFD")
              .replace(/\p{Diacritic}/gu, "")
              .toLowerCase() === "belem",
          "O endereço precisa ser do município de Belém",
        ),
      state: z
        .string()
        .trim()
        .toUpperCase()
        .refine(
          (state) => state === serviceArea.state,
          "O endereço precisa ser do Pará (PA)",
        ),
      latitude: z.number().min(-90).max(90).nullable().optional(),
      longitude: z.number().min(-180).max(180).nullable().optional(),
    })
    const data = bodySchema.parse(request.body)
    const address = await prisma.residentAddress.upsert({
      where: { userId: request.user!.id },
      create: {
        userId: request.user!.id,
        postalCode: data.postalCode.replace("-", ""),
        street: data.street,
        number: data.number,
        neighborhood: data.neighborhood,
        city: serviceArea.city,
        state: serviceArea.state,
        ...(data.complement !== undefined
          ? { complement: data.complement }
          : {}),
        ...(data.latitude !== undefined ? { latitude: data.latitude } : {}),
        ...(data.longitude !== undefined ? { longitude: data.longitude } : {}),
      },
      update: {
        postalCode: data.postalCode.replace("-", ""),
        street: data.street,
        number: data.number,
        neighborhood: data.neighborhood,
        city: serviceArea.city,
        state: serviceArea.state,
        ...(data.complement !== undefined
          ? { complement: data.complement }
          : {}),
        ...(data.latitude !== undefined ? { latitude: data.latitude } : {}),
        ...(data.longitude !== undefined ? { longitude: data.longitude } : {}),
      },
    })
    return response.json(address)
  }

  async updateRole(request: Request, response: Response) {
    const paramsSchema = z.object({ userId: z.uuid() })
    const bodySchema = z.object({ role: z.enum(["citizen", "driver"]) })
    const { userId } = paramsSchema.parse(request.params)
    const { role } = bodySchema.parse(request.body)
    const user = await prisma.user.update({
      where: { id: userId },
      data: { role },
      select: { id: true, name: true, email: true, role: true },
    })
    return response.json(user)
  }
}

export { UsersController }
