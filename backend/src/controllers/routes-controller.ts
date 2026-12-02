import { type Request, type Response } from "express"
import { z } from "zod"
import { prisma } from "../database/prisma.ts"
import { AppError } from "../configs_and_utils/AppError.ts"

class RoutesController {
  async index(request: Request, response: Response) {
    const querySchema = z.object({
      region: z.string().trim().min(1).optional(),
    })
    const { region } = querySchema.parse(request.query)
    const routes = await prisma.collectionRoute.findMany({
      where: {
        active: true,
        ...(region ? { region: { equals: region, mode: "insensitive" } } : {}),
      },
      include: {
        stops: { orderBy: { order: "asc" } },
        schedules: { where: { active: true }, orderBy: { weekday: "asc" } },
        truck: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ region: "asc" }, { name: "asc" }],
    })
    return response.json(routes)
  }

  async create(request: Request, response: Response) {
    const bodySchema = z.object({
      name: z.string().trim().min(2).max(100),
      region: z.string().trim().min(2).max(100),
      description: z.string().trim().max(500).optional(),
      truckId: z.uuid().nullable().optional(),
    })
    const { name, region, description, truckId } = bodySchema.parse(
      request.body,
    )
    const route = await prisma.collectionRoute.create({
      data: {
        name,
        region,
        ...(description !== undefined ? { description } : {}),
        ...(truckId !== undefined ? { truckId } : {}),
      },
    })
    return response.status(201).json(route)
  }

  async manage(request: Request, response: Response) {
    const routes = await prisma.collectionRoute.findMany({
      include: {
        stops: { orderBy: { order: "asc" } },
        schedules: { orderBy: { weekday: "asc" } },
        truck: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ region: "asc" }, { name: "asc" }],
    })
    return response.json(routes)
  }

  async update(request: Request, response: Response) {
    const paramsSchema = z.object({ routeId: z.uuid() })
    const bodySchema = z
      .object({
        name: z.string().trim().min(2).max(100).optional(),
        region: z.string().trim().min(2).max(100).optional(),
        description: z.string().trim().max(500).nullable().optional(),
        truckId: z.uuid().nullable().optional(),
        active: z.boolean().optional(),
      })
      .refine(
        (data) => Object.keys(data).length > 0,
        "Informe ao menos um campo",
      )
    const { routeId } = paramsSchema.parse(request.params)
    const data = bodySchema.parse(request.body)
    const route = await prisma.collectionRoute.update({
      where: { id: routeId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.region !== undefined ? { region: data.region } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.truckId !== undefined ? { truckId: data.truckId } : {}),
        ...(data.active !== undefined ? { active: data.active } : {}),
      },
    })
    return response.json(route)
  }

  async addStop(request: Request, response: Response) {
    const paramsSchema = z.object({ routeId: z.uuid() })
    const bodySchema = z.object({
      order: z.number().int().positive(),
      name: z.string().trim().min(1).max(100),
      address: z.string().trim().min(3).max(250),
      latitude: z.number().min(-90).max(90).nullable().optional(),
      longitude: z.number().min(-180).max(180).nullable().optional(),
    })
    const { routeId } = paramsSchema.parse(request.params)
    const route = await prisma.collectionRoute.findUnique({
      where: { id: routeId },
    })
    if (!route) throw new AppError("Rota não encontrada", 404)
    const { order, name, address, latitude, longitude } = bodySchema.parse(
      request.body,
    )
    const stop = await prisma.routeStop.create({
      data: {
        routeId,
        order,
        name,
        address,
        ...(latitude !== undefined ? { latitude } : {}),
        ...(longitude !== undefined ? { longitude } : {}),
      },
    })
    return response.status(201).json(stop)
  }

  async updateStop(request: Request, response: Response) {
    const paramsSchema = z.object({ routeId: z.uuid(), stopId: z.uuid() })
    const bodySchema = z
      .object({
        order: z.number().int().positive().optional(),
        name: z.string().trim().min(1).max(100).optional(),
        address: z.string().trim().min(3).max(250).optional(),
        latitude: z.number().min(-90).max(90).nullable().optional(),
        longitude: z.number().min(-180).max(180).nullable().optional(),
      })
      .refine(
        (data) => Object.keys(data).length > 0,
        "Informe ao menos um campo",
      )
    const { routeId, stopId } = paramsSchema.parse(request.params)
    const stop = await prisma.routeStop.findFirst({
      where: { id: stopId, routeId },
    })
    if (!stop) throw new AppError("Parada não encontrada nesta rota", 404)
    const data = bodySchema.parse(request.body)
    const updatedStop = await prisma.routeStop.update({
      where: { id: stopId },
      data: {
        ...(data.order !== undefined ? { order: data.order } : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.latitude !== undefined ? { latitude: data.latitude } : {}),
        ...(data.longitude !== undefined ? { longitude: data.longitude } : {}),
      },
    })
    return response.json(updatedStop)
  }

  async removeStop(request: Request, response: Response) {
    const paramsSchema = z.object({ routeId: z.uuid(), stopId: z.uuid() })
    const { routeId, stopId } = paramsSchema.parse(request.params)
    const stop = await prisma.routeStop.findFirst({
      where: { id: stopId, routeId },
    })
    if (!stop) throw new AppError("Parada não encontrada nesta rota", 404)
    await prisma.routeStop.delete({ where: { id: stopId } })
    return response.status(204).send()
  }

  async createSchedule(request: Request, response: Response) {
    const paramsSchema = z.object({ routeId: z.uuid() })
    const bodySchema = z
      .object({
        weekday: z.number().int().min(1).max(7),
        startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
        endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
        active: z.boolean().optional(),
      })
      .refine(
        (data) => data.endTime > data.startTime,
        "O horário final deve ser depois do inicial",
      )
    const { routeId } = paramsSchema.parse(request.params)
    const route = await prisma.collectionRoute.findUnique({
      where: { id: routeId },
    })
    if (!route) throw new AppError("Rota não encontrada", 404)
    const { weekday, startTime, endTime, active } = bodySchema.parse(
      request.body,
    )
    const schedule = await prisma.collectionSchedule.create({
      data: {
        routeId,
        weekday,
        startTime,
        endTime,
        ...(active !== undefined ? { active } : {}),
      },
    })
    return response.status(201).json(schedule)
  }

  async updateSchedule(request: Request, response: Response) {
    const paramsSchema = z.object({ routeId: z.uuid(), scheduleId: z.uuid() })
    const bodySchema = z
      .object({
        weekday: z.number().int().min(1).max(7).optional(),
        startTime: z
          .string()
          .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
          .optional(),
        endTime: z
          .string()
          .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
          .optional(),
        active: z.boolean().optional(),
      })
      .refine(
        (data) => Object.keys(data).length > 0,
        "Informe ao menos um campo",
      )
    const { routeId, scheduleId } = paramsSchema.parse(request.params)
    const data = bodySchema.parse(request.body)
    const schedule = await prisma.collectionSchedule.findFirst({
      where: { id: scheduleId, routeId },
    })
    if (!schedule) throw new AppError("Agenda não encontrada nesta rota", 404)
    const startTime = data.startTime ?? schedule.startTime
    const endTime = data.endTime ?? schedule.endTime
    if (endTime <= startTime)
      throw new AppError("O horário final deve ser depois do inicial")
    const updatedSchedule = await prisma.collectionSchedule.update({
      where: { id: scheduleId },
      data: {
        ...(data.weekday !== undefined ? { weekday: data.weekday } : {}),
        ...(data.startTime !== undefined ? { startTime: data.startTime } : {}),
        ...(data.endTime !== undefined ? { endTime: data.endTime } : {}),
        ...(data.active !== undefined ? { active: data.active } : {}),
      },
    })
    return response.json(updatedSchedule)
  }

  async removeSchedule(request: Request, response: Response) {
    const paramsSchema = z.object({ routeId: z.uuid(), scheduleId: z.uuid() })
    const { routeId, scheduleId } = paramsSchema.parse(request.params)
    const schedule = await prisma.collectionSchedule.findFirst({
      where: { id: scheduleId, routeId },
    })
    if (!schedule) throw new AppError("Agenda não encontrada nesta rota", 404)
    await prisma.collectionSchedule.delete({ where: { id: scheduleId } })
    return response.status(204).send()
  }
}

export { RoutesController }
