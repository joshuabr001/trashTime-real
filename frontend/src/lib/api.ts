export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3333").replace(/\/$/, "")

export type Role = "citizen" | "driver" | "admin"
export type User = { id: string; name: string; email: string; role: Role }
export type Session = { token: string; user: User }
export type Address = {
  postalCode: string
  street: string
  number: string
  complement?: string | null
  neighborhood: string
  city: string
  state: string
  latitude?: number | null
  longitude?: number | null
}
export type Schedule = {
  id: string
  weekday: number
  startTime: string
  endTime: string
  active: boolean
}
export type Stop = {
  id: string
  order: number
  name: string
  address: string
  latitude: number | null
  longitude: number | null
}
export type Route = {
  id: string
  name: string
  region: string
  description: string | null
  active: boolean
  truckId: string | null
  truck: { id: string; code: string; name: string } | null
  schedules: Schedule[]
  stops: Stop[]
}
export type Truck = {
  id: string
  code: string
  name: string
  licensePlate: string | null
  active: boolean
  assignedDriverId: string | null
  assignedDriver: User | null
}
export type Tracking = {
  id: string
  truck: { id: string; code: string; name: string }
  route: { id: string; name: string; region: string } | null
  positions: { latitude: number; longitude: number; accuracyM: number | null; recordedAt: string }[]
}
export type Report = {
  id: string
  protocol: string
  type: string
  status: "open" | "in_progress" | "resolved"
  region: string
  location: string
  description: string
  createdAt: string
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string } = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    })
  } catch {
    throw new Error("Não foi possível conectar à API. Confira se o backend está rodando.")
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (data.issues) {
      const issue = Object.values(data.issues as Record<string, { _errors?: string[] }>).flatMap(
        (value) => value?._errors ?? [],
      )[0]
      throw new Error(issue || "Confira os dados informados.")
    }
    throw new Error(data.message || `Erro HTTP ${response.status}`)
  }
  return data as T
}

export function readSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem("trashtime-session") || "null") as Session | null
  } catch {
    return null
  }
}

export function saveSession(session: Session | null) {
  if (session) localStorage.setItem("trashtime-session", JSON.stringify(session))
  else localStorage.removeItem("trashtime-session")
}

export async function lookupCep(cep: string): Promise<Partial<Address>> {
  const digits = cep.replace(/\D/g, "")
  if (digits.length !== 8) throw new Error("Digite um CEP com 8 números.")
  const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`)
  if (!response.ok) throw new Error("Não foi possível consultar o CEP.")
  const data = await response.json()
  if (data.erro) throw new Error("CEP não encontrado.")
  if (
    data.uf !== "PA" ||
    data.localidade
      ?.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase() !== "belem"
  ) {
    throw new Error("O TrashTime atende endereços de Belém do Pará.")
  }
  return {
    postalCode: digits,
    street: data.logradouro || "",
    neighborhood: data.bairro || "",
    city: "Belém",
    state: "PA",
  }
}

export { locateAddress as geocode } from "./geocoding"
