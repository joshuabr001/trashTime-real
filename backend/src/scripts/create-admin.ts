import { hash } from "bcrypt"
import { prisma } from "../database/prisma.ts"

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD
const name = process.env.ADMIN_NAME?.trim() || "Administrador"

if (!email || !password || password.length < 12) {
  throw new Error(
    "Defina ADMIN_EMAIL e ADMIN_PASSWORD (mínimo de 12 caracteres) no ambiente",
  )
}

const passwordHash = await hash(password, 12)
const existingUser = await prisma.user.findUnique({ where: { email } })
if (existingUser)
  throw new Error(
    "Este e-mail já possui uma conta; use outro e-mail para criar o administrador inicial",
  )

const admin = await prisma.user.create({
  data: { name, email, password: passwordHash, role: "admin" },
  select: { id: true, name: true, email: true, role: true },
})

console.log(`Administrador configurado: ${admin.email}`)
await prisma.$disconnect()
