import { type Request, type Response } from "express"
import { z } from "zod"
import { prisma } from "../database/prisma.ts"
import { AppError } from "../configs_and_utils/AppError.ts"

async function findActiveTracking() {
  const freshSince = new Date(Date.now() - 5 * 60 * 1000)
  const sessions = await prisma.trackingSession.findMany({
    where: {
      endedAt: null,
      truck: { active: true },
      positions: { some: { recordedAt: { gte: freshSince } } },
    },
    include: {
      truck: { select: { id: true, code: true, name: true } },
      route: { select: { id: true, name: true, region: true } },
      positions: {
        orderBy: { recordedAt: "desc" },
        take: 1,
        select: {
          latitude: true,
          longitude: true,
          accuracyM: true,
          recordedAt: true,
        },
      },
    },
    orderBy: { startedAt: "desc" },
  })
  return sessions.map(({ driverId: _driverId, ...session }) => session)
}

class TrackingController {
  async trucks(request: Request, response: Response) {
    const trucks = await prisma.truck.findMany({
      where: { assignedDriverId: request.user!.id, active: true },
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    })
    return response.json(trucks)
  }

  async start(request: Request, response: Response) {
    const bodySchema = z.object({
      truckId: z.uuid(),
      routeId: z.uuid().optional(),
    })
    const { truckId, routeId } = bodySchema.parse(request.body)
    const [truck, activeSession, driverSession] = await Promise.all([
      prisma.truck.findUnique({ where: { id: truckId } }),
      prisma.trackingSession.findFirst({ where: { truckId, endedAt: null } }),
      prisma.trackingSession.findFirst({
        where: { driverId: request.user!.id, endedAt: null },
      }),
    ])
    if (!truck || !truck.active)
      throw new AppError("Caminhão não encontrado ou inativo", 404)
    if (truck.assignedDriverId !== request.user!.id)
      throw new AppError("Caminhão não está atribuído a este motorista", 403)
    if (activeSession || driverSession)
      throw new AppError("Já existe um rastreamento ativo", 409)
    if (routeId) {
      const route = await prisma.collectionRoute.findFirst({
        where: {
          id: routeId,
          active: true,
          OR: [{ truckId: null }, { truckId }],
        },
      })
      if (!route)
        throw new AppError(
          "Rota não encontrada ou não atribuída a este caminhão",
          404,
        )
    }
    const session = await prisma.trackingSession.create({
      data: {
        truckId,
        driverId: request.user!.id,
        ...(routeId !== undefined ? { routeId } : {}),
        activeTruckId: truckId,
        activeDriverId: request.user!.id,
      },
      include: {
        truck: { select: { id: true, code: true, name: true } },
        route: { select: { id: true, name: true, region: true } },
      },
    })
    return response.status(201).json(session)
  }

  async addPosition(request: Request, response: Response) {
    const paramsSchema = z.object({ sessionId: z.uuid() })
    const bodySchema = z.object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      accuracyM: z.number().positive().max(100000).optional(),
      recordedAt: z.iso.datetime().optional(),
    })
    const { sessionId } = paramsSchema.parse(request.params)
    const session = await prisma.trackingSession.findUnique({
      where: { id: sessionId },
    })
    if (!session || session.endedAt)
      throw new AppError("Rastreamento não está ativo", 404)
    if (session.driverId !== request.user!.id)
      throw new AppError("Este rastreamento pertence a outro motorista", 403)
    const { latitude, longitude, accuracyM, recordedAt } = bodySchema.parse(
      request.body,
    )
    const positionTime = recordedAt ? new Date(recordedAt) : new Date()
    if (positionTime.getTime() > Date.now() + 60 * 1000) {
      throw new AppError("Horário da posição não pode estar no futuro", 400)
    }
    const position = await prisma.truckPosition.create({
      data: {
        sessionId,
        latitude,
        longitude,
        ...(accuracyM !== undefined ? { accuracyM } : {}),
        recordedAt: positionTime,
      },
    })
    return response.status(201).json(position)
  }

  async stop(request: Request, response: Response) {
    const paramsSchema = z.object({ sessionId: z.uuid() })
    const { sessionId } = paramsSchema.parse(request.params)
    const session = await prisma.trackingSession.findUnique({
      where: { id: sessionId },
    })
    if (!session || session.endedAt)
      throw new AppError("Rastreamento não está ativo", 404)
    if (session.driverId !== request.user!.id)
      throw new AppError("Este rastreamento pertence a outro motorista", 403)
    await prisma.trackingSession.update({
      where: { id: sessionId },
      data: { endedAt: new Date(), activeTruckId: null, activeDriverId: null },
    })
    return response.status(204).send()
  }

  async active(request: Request, response: Response) {
    return response.json(await findActiveTracking())
  }

  async mine(request: Request, response: Response) {
    const session = await prisma.trackingSession.findFirst({
      where: { driverId: request.user!.id, endedAt: null },
      include: {
        truck: { select: { id: true, code: true, name: true } },
        route: { select: { id: true, name: true, region: true } },
      },
    })
    return response.json(session)
  }

  stream(request: Request, response: Response) {
    response.setHeader("Content-Type", "text/event-stream")
    response.setHeader("Cache-Control", "no-cache, no-transform")
    response.setHeader("Connection", "keep-alive")
    response.flushHeaders()

    let closed = false
    let querying = false
    let lastPayload = ""
    const sendUpdate = async () => {
      if (closed || querying) return
      querying = true
      try {
        const payload = JSON.stringify(await findActiveTracking())
        if (payload !== lastPayload && !closed) {
          lastPayload = payload
          response.write(`event: trucks\ndata: ${payload}\n\n`)
        }
      } catch (error) {
        console.error("Falha ao atualizar stream de localização", error)
      } finally {
        querying = false
      }
    }

    void sendUpdate()
    const updateTimer = setInterval(() => void sendUpdate(), 5000)
    const heartbeatTimer = setInterval(
      () => response.write(": keep-alive\n\n"),
      25000,
    )
    request.on("close", () => {
      closed = true
      clearInterval(updateTimer)
      clearInterval(heartbeatTimer)
    })
  }
}

export { TrackingController }
