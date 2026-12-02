import { type Request, type Response } from "express"
import { z } from "zod"
import { prisma } from "../database/prisma.ts"
import { AppError } from "../configs_and_utils/AppError.ts"

class TrucksController {
  async index(request: Request, response: Response) {
    const trucks = await prisma.truck.findMany({
      orderBy: { code: "asc" },
      include: {
        assignedDriver: { select: { id: true, name: true, email: true } },
      },
    })
    return response.json(trucks)
  }

  async create(request: Request, response: Response) {
    const bodySchema = z.object({
      code: z.string().trim().min(1).max(30),
      name: z.string().trim().min(2).max(100),
      licensePlate: z.string().trim().max(20).optional(),
    })
    const { code, name, licensePlate } = bodySchema.parse(request.body)
    const truck = await prisma.truck.create({
      data: {
        code,
        name,
        ...(licensePlate !== undefined ? { licensePlate } : {}),
      },
    })
    return response.status(201).json(truck)
  }

  async update(request: Request, response: Response) {
    const paramsSchema = z.object({ truckId: z.uuid() })
    const bodySchema = z
      .object({
        code: z.string().trim().min(1).max(30).optional(),
        name: z.string().trim().min(2).max(100).optional(),
        licensePlate: z.string().trim().max(20).nullable().optional(),
        active: z.boolean().optional(),
      })
      .refine(
        (data) => Object.keys(data).length > 0,
        "Informe ao menos um campo",
      )
    const { truckId } = paramsSchema.parse(request.params)
    const data = bodySchema.parse(request.body)
    const existingTruck = await prisma.truck.findUnique({
      where: { id: truckId },
    })
    if (!existingTruck) throw new AppError("Caminhão não encontrado", 404)
    if (data.active === false && existingTruck.active) {
      const activeSession = await prisma.trackingSession.findFirst({
        where: { truckId, endedAt: null },
      })
      if (activeSession) {
        throw new AppError(
          "Encerre o rastreamento antes de desativar o caminhão",
          409,
        )
      }
    }
    const truck = await prisma.truck.update({
      where: { id: truckId },
      data: {
        ...(data.code !== undefined ? { code: data.code } : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.licensePlate !== undefined
          ? { licensePlate: data.licensePlate }
          : {}),
        ...(data.active !== undefined ? { active: data.active } : {}),
      },
      include: {
        assignedDriver: { select: { id: true, name: true, email: true } },
      },
    })
    return response.json(truck)
  }

  async assignDriver(request: Request, response: Response) {
    const paramsSchema = z.object({ truckId: z.uuid() })
    const bodySchema = z.object({ driverId: z.uuid().nullable() })
    const { truckId } = paramsSchema.parse(request.params)
    const { driverId } = bodySchema.parse(request.body)
    if (driverId) {
      const driver = await prisma.user.findUnique({ where: { id: driverId } })
      if (!driver || driver.role !== "driver")
        throw new AppError("Motorista não encontrado", 404)
    }
    const existingTruck = await prisma.truck.findUnique({
      where: { id: truckId },
    })
    if (!existingTruck) throw new AppError("Caminhão não encontrado", 404)
    if (existingTruck.assignedDriverId !== driverId) {
      const activeSession = await prisma.trackingSession.findFirst({
        where: { truckId, endedAt: null },
      })
      if (activeSession) {
        throw new AppError(
          "Encerre o rastreamento antes de trocar o motorista",
          409,
        )
      }
    }
    const truck = await prisma.truck.update({
      where: { id: truckId },
      data: { assignedDriverId: driverId },
      include: {
        assignedDriver: { select: { id: true, name: true, email: true } },
      },
    })
    return response.json(truck)
  }
}

export { TrucksController }
