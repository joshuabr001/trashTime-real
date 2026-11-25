import * as SecureStore from "expo-secure-store";
import type { Auth, Tracking } from "./api";

export type TrackingState = { session: Tracking; stopping: boolean };
export type Telemetry = {
  sentAt?: string;
  accuracy?: number | null;
  error?: string;
};

async function read<T>(key: string): Promise<T | null> {
  const value = await SecureStore.getItemAsync(key);
  return value ? (JSON.parse(value) as T) : null;
}
async function write(key: string, value: unknown) {
  if (value === null) await SecureStore.deleteItemAsync(key);
  else await SecureStore.setItemAsync(key, JSON.stringify(value));
}
export const storage = {
  auth: () => read<Auth>("auth"),
  saveAuth: (value: Auth | null) => write("auth", value),
  tracking: () => read<TrackingState>("tracking"),
  saveTracking: (value: TrackingState | null) => write("tracking", value),
  telemetry: () => read<Telemetry>("telemetry"),
  saveTelemetry: (value: Telemetry | null) => write("telemetry", value),
};
