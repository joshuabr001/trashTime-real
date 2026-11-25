import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { PermissionsAndroid, Platform } from "react-native";
import { api, ApiError, type Auth, type Tracking } from "./api";
import { storage } from "./storage";

export const LOCATION_TASK = "trashtime-location";
let pending: Promise<unknown> = Promise.resolve();
// Serializa envio e encerramento: nenhum novo envio começa depois de parar.
function exclusive<T>(action: () => Promise<T>): Promise<T> {
  const next = pending.then(action, action);
  pending = next.catch(() => {});
  return next;
}

async function stopDevice() {
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK))
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
  LOCATION_TASK,
  async ({ data, error }) => {
    await exclusive(async () => {
      try {
        if (error) throw new Error(error.message);
        const [auth, state] = await Promise.all([
          storage.auth(),
          storage.tracking(),
        ]);
        if (!auth || !state || state.stopping) {
          await stopDevice();
          return;
        }
        // Só publica a posição mais recente; não apresenta pontos antigos como tempo real.
        const location = data?.locations?.reduce<
          Location.LocationObject | undefined
        >(
          (latest, point) =>
            !latest || point.timestamp > latest.timestamp ? point : latest,
          undefined,
        );
        if (!location || Date.now() - location.timestamp > 120000) return;
        const { latitude, longitude, accuracy } = location.coords;
        await api(`/tracking/${state.session.id}/positions`, auth.token, {
          latitude,
          longitude,
          ...(accuracy != null && accuracy > 0 && accuracy <= 100000
            ? { accuracyM: accuracy }
            : {}),
          recordedAt: new Date(location.timestamp).toISOString(),
        });
        await storage.saveTelemetry({
          sentAt: new Date().toISOString(),
          accuracy,
        });
      } catch (error) {
        const previous = await storage.telemetry();
        await storage.saveTelemetry({
          ...previous,
          error:
            error instanceof Error
              ? error.message
              : "Falha ao enviar localização.",
        });
        if (error instanceof ApiError && [401, 403, 404].includes(error.status))
          await stopDevice();
      }
    });
  },
);

export async function requestPermissions() {
  if (!(await TaskManager.isAvailableAsync()))
    throw new Error(
      "Instale a versão Android do TrashTime. O Expo Go não suporta este rastreamento.",
    );
  if (!(await Location.hasServicesEnabledAsync()))
    throw new Error("Ative a localização do celular.");
  const foreground = await Location.requestForegroundPermissionsAsync();
  if (!foreground.granted)
    throw new Error(
      "Permita o acesso à localização nas configurações do aplicativo.",
    );
  const background = await Location.requestBackgroundPermissionsAsync();
  if (!background.granted)
    throw new Error(
      "Selecione Permitir o tempo todo para compartilhar com a tela bloqueada.",
    );
  if (Platform.OS === "android" && Number(Platform.Version) >= 33) {
    const permission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    if (permission !== PermissionsAndroid.RESULTS.GRANTED)
      throw new Error(
        "Permita as notificações para acompanhar quando o rastreamento está ativo.",
      );
  }
}

export async function resumeTracking(auth: Auth, session: Tracking) {
  return exclusive(async () => {
    await storage.saveAuth(auth);
    await storage.saveTracking({ session, stopping: false });
    await storage.saveTelemetry(null);
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 10000,
      distanceInterval: 10,
      foregroundService: {
        notificationTitle: "TrashTime · coleta em andamento",
        notificationBody:
          "Sua localização está sendo compartilhada. Abra o app para encerrar.",
        notificationColor: "#49CE84",
        killServiceOnDestroy: false,
      },
    });
  });
}

export async function endTracking(auth: Auth, session: Tracking) {
  return exclusive(async () => {
    await storage.saveTracking({ session, stopping: true });
    await stopDevice();
    try {
      await api(`/tracking/${session.id}/stop`, auth.token, {});
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
    await storage.saveTracking(null);
    await storage.saveTelemetry(null);
  });
}

export async function reconcile(auth: Auth) {
  return exclusive(async () => {
    const remote = await api<Tracking | null>("/tracking/mine", auth.token);
    const local = await storage.tracking();
    if (!remote) {
      await stopDevice();
      await storage.saveTracking(null);
      await storage.saveTelemetry(null);
      return null;
    }
    if (local?.session.id !== remote.id) await stopDevice();
    const state = {
      session: remote,
      stopping: local?.session.id === remote.id && local.stopping,
    };
    await storage.saveTracking(state);
    return state;
  });
}

export const isTracking = () =>
  Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
