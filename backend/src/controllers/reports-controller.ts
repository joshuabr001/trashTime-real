import { type Request, type Response } from "express"
import { z } from "zod"
import { prisma } from "../database/prisma.ts"
import { AppError } from "../configs_and_utils/AppError.ts"

class ReportsController {
  async create(request: Request, response: Response) {
    const bodySchema = z.object({
      requestId: z.uuid(),
      type: z.enum([
        "missed_collection",
        "overflowing_bin",
        "illegal_dumping",
        "other",
      ]),
      region: z.string().trim().min(2).max(100),
      location: z.string().trim().min(3).max(250),
      description: z.string().trim().min(10).max(2000),
    })
    const data = bodySchema.parse(request.body)
    const existingReport = await prisma.report.findUnique({
      where: { requestId: data.requestId },
    })
    if (existingReport) {
      if (existingReport.citizenId !== request.user!.id) {
        throw new AppError("Identificador de solicitação já utilizado", 409)
      }
      return response.json(existingReport)
    }
    const report = await prisma.report.create({
      data: { ...data, citizenId: request.user!.id },
    })
    return response.status(201).json(report)
  }

  async mine(request: Request, response: Response) {
    const reports = await prisma.report.findMany({
      where: { citizenId: request.user!.id },
      orderBy: { createdAt: "desc" },
    })
    return response.json(reports)
  }

  async index(request: Request, response: Response) {
    const querySchema = z.object({
      status: z.enum(["open", "in_progress", "resolved"]).optional(),
      region: z.string().trim().min(1).optional(),
    })
    const { status, region } = querySchema.parse(request.query)
    const reports = await prisma.report.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(region ? { region: { equals: region, mode: "insensitive" } } : {}),
      },
      include: { citizen: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    })
    return response.json(reports)
  }

  async updateStatus(request: Request, response: Response) {
    const paramsSchema = z.object({ reportId: z.uuid() })
    const bodySchema = z.object({
      status: z.enum(["open", "in_progress", "resolved"]),
    })
    const { reportId } = paramsSchema.parse(request.params)
    const { status } = bodySchema.parse(request.body)
    const report = await prisma.report.update({
      where: { id: reportId },
      data: { status },
    })
    return response.json(report)
  }
}

export { ReportsController }
