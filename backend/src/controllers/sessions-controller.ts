import { compare } from "bcrypt"
import { type Request, type Response } from "express"
import jwt from "jsonwebtoken"
import { z } from "zod"
import { authConfig } from "../configs_and_utils/auth.ts"
import { prisma } from "../database/prisma.ts"
import { AppError } from "../configs_and_utils/AppError.ts"

class SessionsController {
  async create(request: Request, response: Response) {
    const bodySchema = z.object({
      email: z.email().trim().toLowerCase(),
      password: z.string().min(1),
    })
    const { email, password } = bodySchema.parse(request.body)
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user || !(await compare(password, user.password))) {
      throw new AppError("E-mail ou senha inválidos", 401)
    }

    const token = jwt.sign({ role: user.role }, authConfig.jwt.secret, {
      subject: user.id,
      expiresIn: authConfig.jwt.expiresIn,
    })
    return response.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    })
  }
}

export { SessionsController }
