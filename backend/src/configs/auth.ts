import type { SignOptions } from "jsonwebtoken"

const secret = process.env.AUTH_SECRET

if (!secret || secret.length < 32) {
  throw new Error("AUTH_SECRET must contain at least 32 characters")
}

export const authConfig = {
  jwt: {
    secret,
    expiresIn: "1d" as const satisfies SignOptions["expiresIn"],
  },
}
