import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  api,
  type Auth,
  type Route,
  type Tracking,
  type Truck,
} from "../lib/api";
import { storage, type Telemetry, type TrackingState } from "../lib/storage";
import {
  endTracking,
  isTracking,
  reconcile,
  requestPermissions,
  resumeTracking,
} from "../lib/tracking";

export default function DriverScreen() {
  const [auth, setAuth] = useState<Auth | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [truckId, setTruckId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [tracking, setTracking] = useState<TrackingState | null>(null);
  const [running, setRunning] = useState(false);
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [synced, setSynced] = useState(false);

  const refresh = useCallback(async (session: Auth) => {
    setSynced(false);
    const current = await reconcile(session);
    setTracking(current);
    setRunning(await isTracking());
    const [vehicles, itineraries] = await Promise.all([
      api<Truck[]>("/tracking/trucks", session.token),
      api<Route[]>("/routes"),
    ]);
    setTrucks(vehicles);
    setRoutes(itineraries);
    setTruckId((previous) =>
      vehicles.some((truck) => truck.id === previous)
        ? previous
        : vehicles[0]?.id || "",
    );
    setSynced(true);
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const session = await storage.auth();
        setAuth(session);
        setTracking(await storage.tracking());
        if (session) await refresh(session);
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "Não foi possível carregar o app.",
        );
      } finally {
        setReady(true);
      }
    })();
  }, [refresh]);

  useEffect(() => {
    if (!auth) return;
    const update = async () => {
      try {
        setTelemetry(await storage.telemetry());
        setRunning(await isTracking());
      } catch {
        /* Uma próxima leitura atualiza o status. */
      }
    };
    void update();
    const timer = setInterval(() => void update(), 3000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void update();
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [auth]);

  async function action(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Não foi possível concluir.",
      );
    } finally {
      try {
        setTracking(await storage.tracking());
        setRunning(await isTracking());
      } catch {
        setMessage(
          "Não foi possível verificar o GPS. Confira as permissões e use a versão Android instalada.",
        );
      } finally {
        setBusy(false);
      }
    }
  }

  async function login() {
    const session = await api<Auth>("/sessions", undefined, {
      email: email.trim(),
      password,
    });
    if (session.user.role !== "driver")
      throw new Error("Use uma conta de motorista autorizada pela gestão.");
    const previous = await storage.auth();
    if (
      previous &&
      previous.user.id !== session.user.id &&
      (await storage.tracking())
    )
      throw new Error(
        "Entre com o motorista da coleta atual e encerre-a antes de trocar de conta.",
      );
    await storage.saveAuth(session);
    setAuth(session);
    setPassword("");
    await refresh(session);
  }

  function start() {
    Alert.alert(
      "Compartilhar localização",
      "Durante a coleta, o TrashTime usa sua localização mesmo com a tela bloqueada e mostra a posição do caminhão aos cidadãos. Permita a localização o tempo todo na próxima tela. Você pode parar pelo botão Encerrar coleta.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Continuar",
          onPress: () =>
            void action(async () => {
              if (!auth) return;
              await requestPermissions();
              // Recupera uma coleta criada anteriormente, inclusive após timeout na resposta.
              const current = await reconcile(auth);
              if (current?.stopping)
                throw new Error(
                  "Conclua o encerramento pendente antes de iniciar outra coleta.",
                );
              const session =
                current?.session ||
                (await api<Tracking>("/tracking/start", auth.token, {
                  truckId,
                  ...(routeId ? { routeId } : {}),
                }));
              await resumeTracking(auth, session);
            }),
        },
      ],
    );
  }

  const button = (
    label: string,
    onPress: () => void,
    secondary = false,
    disabled = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy || disabled}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondary,
        (busy || disabled) && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonText, secondary && styles.secondaryText]}>
        {label}
      </Text>
    </Pressable>
  );
  if (!ready)
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color="#49ce84" />
      </SafeAreaView>
    );
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.brand}>
          TrashTime <Text style={styles.tag}>MOTORISTA</Text>
        </Text>
        <Text style={styles.title}>
          {auth ? "Sua coleta começa aqui" : "Bom trabalho, motorista"}
        </Text>
        <Text style={styles.subtitle}>
          {auth
            ? `Olá, ${auth.user.name}. Acompanhe o compartilhamento do caminhão.`
            : "Entre para compartilhar a localização do caminhão com Belém."}
        </Text>
        {!!message && (
          <Text accessibilityRole="alert" style={styles.notice}>
            {message}
          </Text>
        )}
        {busy && <ActivityIndicator color="#49ce84" />}
        {!auth ? (
          <View style={styles.card}>
            <Text style={styles.label}>E-mail</Text>
            <TextInput
              accessibilityLabel="E-mail"
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
            <Text style={styles.label}>Senha</Text>
            <TextInput
              accessibilityLabel="Senha"
              style={styles.input}
              secureTextEntry
              autoComplete="current-password"
              value={password}
              onChangeText={setPassword}
            />
            {button(
              "Entrar",
              () => void action(login),
              false,
              !email.trim() || !password,
            )}
            <Text style={styles.subtitle}>
              A gestão precisa autorizar sua conta como motorista e vincular um
              caminhão.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.label}>STATUS DA COLETA</Text>
              <Text style={styles.status}>
                {tracking?.stopping
                  ? "Encerramento pendente"
                  : running
                    ? "Localização ativada"
                    : tracking
                      ? "Compartilhamento interrompido"
                      : "Pronto para começar"}
              </Text>
              {tracking && (
                <Text style={styles.subtitle}>
                  {tracking.session.truck.code} · {tracking.session.truck.name}
                  {tracking.session.route
                    ? `\n${tracking.session.route.name}`
                    : ""}
                </Text>
              )}
              <Text style={styles.subtitle}>
                {telemetry?.sentAt
                  ? `Último envio: ${new Date(telemetry.sentAt).toLocaleTimeString("pt-BR")}`
                  : "Nenhuma posição enviada nesta coleta."}
              </Text>
              {telemetry?.accuracy != null && (
                <Text style={styles.subtitle}>
                  Precisão aproximada: {Math.round(telemetry.accuracy)} m
                </Text>
              )}
              {!!telemetry?.error && (
                <Text style={styles.notice}>{telemetry.error}</Text>
              )}
              {tracking?.stopping && (
                <Text style={styles.notice}>
                  {running
                    ? "Não foi possível parar o serviço. Tente encerrar novamente."
                    : "O GPS foi parado. Reconecte à internet e confirme o encerramento no servidor."}
                </Text>
              )}
              {!tracking && (
                <>
                  <Text style={styles.label}>CAMINHÃO</Text>
                  {trucks.length ? (
                    trucks.map((truck) => (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ checked: truckId === truck.id }}
                        key={truck.id}
                        disabled={busy}
                        onPress={() => {
                          setTruckId(truck.id);
                          setRouteId("");
                        }}
                        style={[
                          styles.choice,
                          truckId === truck.id && styles.selected,
                        ]}
                      >
                        <Text style={styles.choiceText}>
                          {truck.code} · {truck.name}
                        </Text>
                      </Pressable>
                    ))
                  ) : (
                    <Text style={styles.subtitle}>
                      Nenhum caminhão vinculado. Peça à gestão para atribuir um
                      veículo à sua conta.
                    </Text>
                  )}
                  <Text style={styles.label}>ROTA</Text>
                  {[
                    { id: "", name: "Sem rota definida", region: "" },
                    ...routes.filter(
                      (route) =>
                        route.active &&
                        (!route.truckId || route.truckId === truckId),
                    ),
                  ].map((route) => (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ checked: routeId === route.id }}
                      key={route.id}
                      disabled={busy}
                      onPress={() => setRouteId(route.id)}
                      style={[
                        styles.choice,
                        routeId === route.id && styles.selected,
                      ]}
                    >
                      <Text style={styles.choiceText}>
                        {route.name}
                        {route.region ? ` · ${route.region}` : ""}
                      </Text>
                    </Pressable>
                  ))}
                </>
              )}
              {!tracking?.stopping &&
                !running &&
                button(
                  tracking ? "Retomar compartilhamento" : "Iniciar coleta",
                  start,
                  false,
                  !synced || (!tracking && !truckId),
                )}
              {tracking &&
                button(
                  tracking.stopping
                    ? "Confirmar encerramento"
                    : "Encerrar coleta",
                  () =>
                    void action(async () => {
                      await endTracking(auth, tracking.session);
                      await refresh(auth);
                    }),
                  true,
                )}
            </View>
            <Text style={styles.subtitle}>
              Mantenha a localização e a internet ativadas. Sem conexão, novos
              pontos serão enviados quando o sinal voltar; o percurso offline
              não fica salvo.
            </Text>
            {button(
              "Atualizar dados",
              () => void action(() => refresh(auth)),
              true,
            )}
            {button(
              "Permissões do celular",
              () => void Linking.openSettings(),
              true,
            )}
            {button(
              "Entrar novamente",
              () => {
                setAuth(null);
                setSynced(false);
              },
              true,
              running,
            )}
            {!tracking &&
              button(
                "Sair",
                () =>
                  void action(async () => {
                    const current = await reconcile(auth);
                    if (current)
                      throw new Error("Encerre a coleta antes de sair.");
                    await storage.saveAuth(null);
                    setAuth(null);
                    setTelemetry(null);
                  }),
                true,
              )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#101a14" },
  content: {
    padding: 24,
    gap: 16,
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
    paddingBottom: 48,
  },
  brand: { color: "#fff", fontSize: 24, fontWeight: "800", marginTop: 16 },
  tag: { color: "#49ce84", fontSize: 12 },
  title: { color: "#f2f8f4", fontSize: 32, fontWeight: "700", marginTop: 18 },
  subtitle: { color: "#abc2b3", fontSize: 15, lineHeight: 23 },
  card: { padding: 20, borderRadius: 22, backgroundColor: "#1b2b21", gap: 14 },
  label: { color: "#b2cbbc", fontSize: 13, fontWeight: "700" },
  status: { color: "#70eba3", fontSize: 24, fontWeight: "700" },
  input: {
    backgroundColor: "#101a14",
    borderColor: "#3d5947",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    color: "white",
    fontSize: 16,
  },
  button: {
    minHeight: 52,
    justifyContent: "center",
    padding: 15,
    backgroundColor: "#49ce84",
    borderRadius: 14,
  },
  buttonText: {
    textAlign: "center",
    color: "#092416",
    fontWeight: "700",
    fontSize: 16,
  },
  secondary: {
    backgroundColor: "#233d2d",
    borderWidth: 1,
    borderColor: "#3d5947",
  },
  secondaryText: { color: "#d3efde" },
  disabled: { opacity: 0.45 },
  notice: {
    color: "#ffe1a0",
    backgroundColor: "#42371f",
    padding: 14,
    borderRadius: 12,
    lineHeight: 22,
  },
  choice: {
    padding: 15,
    borderWidth: 1,
    borderColor: "#3d5947",
    borderRadius: 12,
  },
  selected: { borderColor: "#49ce84", backgroundColor: "#123b24" },
  choiceText: { color: "#eff8f2", fontSize: 16 },
});
