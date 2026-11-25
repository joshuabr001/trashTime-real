export type Auth = {
  token: string;
  user: { id: string; name: string; role: string };
};
export type Truck = { id: string; code: string; name: string };
export type Route = {
  id: string;
  name: string;
  region: string;
  truckId: string | null;
  active: boolean;
};
export type Tracking = { id: string; truck: Truck; route: Route | null };

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:3333"
).replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  token?: string,
  body?: unknown,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (response.status === 204) return undefined as T;
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new ApiError(
        data.message || "Não foi possível concluir a solicitação.",
        response.status,
      );
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new Error(
      "Sem conexão com o servidor. Confira a internet e o endereço da API.",
    );
  } finally {
    clearTimeout(timer);
  }
}
