import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../generated/prisma/client.ts"

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error("DATABASE_URL environment variable is required")

const adapter = new PrismaPg({ connectionString })
const prisma = new PrismaClient({ adapter })

export { prisma }
