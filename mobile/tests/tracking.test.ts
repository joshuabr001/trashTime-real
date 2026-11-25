import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  values: new Map<string, string>(),
  callback: null as null | ((event: unknown) => Promise<void>),
  running: false,
  fetch: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
  foreground: vi.fn(),
  background: vi.fn(),
}));
vi.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mocks.values.get(key) || null,
  setItemAsync: async (key: string, value: string) => {
    mocks.values.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    mocks.values.delete(key);
  },
}));
vi.mock("react-native", () => ({
  Platform: { OS: "android", Version: 33 },
  PermissionsAndroid: {
    PERMISSIONS: { POST_NOTIFICATIONS: "notifications" },
    RESULTS: { GRANTED: "granted" },
    request: async () => "granted",
  },
}));
vi.mock("expo-task-manager", () => ({
  defineTask: (_name: string, callback: typeof mocks.callback) => {
    mocks.callback = callback;
  },
  isAvailableAsync: async () => true,
}));
vi.mock("expo-location", () => ({
  Accuracy: { High: 4 },
  hasServicesEnabledAsync: async () => true,
  hasStartedLocationUpdatesAsync: async () => mocks.running,
  startLocationUpdatesAsync: mocks.start,
  stopLocationUpdatesAsync: mocks.stop,
  requestForegroundPermissionsAsync: mocks.foreground,
  requestBackgroundPermissionsAsync: mocks.background,
}));

import {
  endTracking,
  reconcile,
  requestPermissions,
  resumeTracking,
} from "../src/lib/tracking";
import { storage } from "../src/lib/storage";

const auth = {
  token: "test",
  user: { id: "driver", name: "Motorista", role: "driver" },
};
const session = {
  id: "session",
  truck: { id: "truck", code: "CT-01", name: "Coleta" },
  route: null,
};
const point = (timestamp = Date.now()) => ({
  timestamp,
  coords: { latitude: -1.45, longitude: -48.48, accuracy: 12 },
});
beforeEach(() => {
  mocks.values.clear();
  mocks.running = false;
  vi.clearAllMocks();
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.start.mockImplementation(async () => {
    mocks.running = true;
  });
  mocks.stop.mockImplementation(async () => {
    mocks.running = false;
  });
  mocks.foreground.mockResolvedValue({ granted: true });
  mocks.background.mockResolvedValue({ granted: true });
  mocks.fetch.mockResolvedValue({
    ok: true,
    status: 201,
    json: async () => ({}),
  });
});

describe("rastreamento do motorista", () => {
  it("envia a posição mais recente com autenticação e data de captura", async () => {
    await resumeTracking(auth, session);
    const newest = point();
    await mocks.callback!({
      data: { locations: [newest, point(Date.now() - 10000)] },
    });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = mocks.fetch.mock.calls[0];
    expect(url).toContain("/tracking/session/positions");
    expect(options.headers.Authorization).toBe("Bearer test");
    expect(JSON.parse(options.body)).toEqual({
      latitude: -1.45,
      longitude: -48.48,
      accuracyM: 12,
      recordedAt: new Date(newest.timestamp).toISOString(),
    });
    expect((await storage.telemetry())?.sentAt).toBeTruthy();
  });
  it("para o GPS offline, mantém encerramento pendente e ignora novos pontos", async () => {
    await resumeTracking(auth, session);
    mocks.fetch.mockRejectedValueOnce(new Error("offline"));
    await expect(endTracking(auth, session)).rejects.toThrow("Sem conexão");
    expect(mocks.running).toBe(false);
    expect((await storage.tracking())?.stopping).toBe(true);
    await mocks.callback!({ data: { locations: [point()] } });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    await endTracking(auth, session);
    expect(await storage.tracking()).toBeNull();
  });
  it("interrompe o GPS quando o token expira", async () => {
    await resumeTracking(auth, session);
    mocks.fetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ message: "Token expirado" }),
    });
    await mocks.callback!({ data: { locations: [point()] } });
    expect(mocks.running).toBe(false);
    expect((await storage.telemetry())?.error).toBe("Token expirado");
  });
  it("não publica ponto antigo e volta a enviar após falha de conexão", async () => {
    await resumeTracking(auth, session);
    await mocks.callback!({
      data: { locations: [point(Date.now() - 180000)] },
    });
    expect(mocks.fetch).not.toHaveBeenCalled();
    mocks.fetch.mockRejectedValueOnce(new Error("offline"));
    await mocks.callback!({ data: { locations: [point()] } });
    expect(mocks.running).toBe(true);
    await mocks.callback!({ data: { locations: [point()] } });
    expect((await storage.telemetry())?.error).toBeUndefined();
  });
  it("recupera sessão remota sem iniciar GPS sem ação do motorista", async () => {
    mocks.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => session,
    });
    expect((await reconcile(auth))?.session.id).toBe(session.id);
    expect(mocks.start).not.toHaveBeenCalled();
  });
  it("limpa sessão local encerrada no servidor", async () => {
    await resumeTracking(auth, session);
    mocks.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => null,
    });
    expect(await reconcile(auth)).toBeNull();
    expect(mocks.running).toBe(false);
    expect(await storage.tracking()).toBeNull();
  });
  it("exige autorização antes de usar localização em segundo plano", async () => {
    mocks.foreground.mockResolvedValueOnce({ granted: false });
    await expect(requestPermissions()).rejects.toThrow("Permita");
    expect(mocks.background).not.toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
    mocks.background.mockResolvedValueOnce({ granted: false });
    await expect(requestPermissions()).rejects.toThrow("Permitir o tempo todo");
  });
});
