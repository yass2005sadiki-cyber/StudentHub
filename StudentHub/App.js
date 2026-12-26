import React, { useState, useEffect, useRef } from "react";
import {
  View,
  ScrollView,
  RefreshControl,
  BackHandler,
  ActivityIndicator,
  Pressable,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  Motion,
  useMotion,
  Enter,
  Row,
  T,
  I,
  Tap,
  s,
  ink,
  green,
  muted,
  line,
  paper,
  Empty,
  Button,
} from "./src/components/ui";
import LoginScreen from "./src/screens/LoginScreen";
import {
  Home,
  Planning,
  Grades,
  News,
  Absences,
  Profile,
  Alerts,
} from "./src/screens/Campus";
import { saveToken, getToken, clearToken } from "./src/services/session";
import { demo, load, setRead } from "./src/services/data";
const pages = {
  Accueil: Home,
  Planning,
  Notes: Grades,
  Annonces: News,
  Absences,
  Profil: Profile,
  Notifications: Alerts,
};
const tabs = {
  Accueil: "home",
  Planning: "calendar",
  Notes: "bar-chart-2",
  Annonces: "message-square",
  Profil: "user",
};
const fields = {
  Planning: "timetable",
  Notes: "grades",
  Annonces: "announcements",
  Notifications: "notifications",
  Absences: "absences",
};
function Portal({ session, logout }) {
  const [route, R] = useState({
      name: "Accueil",
    }),
    [data, D] = useState(() => (session.demo ? demo() : null)),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [saving, setSaving] = useState(false),
    [busy, B] = useState(false),
    [now, N] = useState(new Date());
  const { name, initial } = route,
    Screen = pages[name],
    issue = data?.issues?.[fields[name]];
  const go = (name, initial) => R({ name, initial });
  const request = useRef(0);
  const writing = useRef(false);
  const read = (data?.notifications || []).filter(x => x.read).map(x => x.id);
  async function mark(ids, value = true) {
    if (writing.current || busy) return;
    setNotice("");
    writing.current = true;
    setSaving(true);
    const version = request.current;
    let failed = 0;
    try {
      for (const id of ids) {
        if (version !== request.current) break;
        try {
          if (!session.demo) await setRead(session.token, id, value);
          if (version !== request.current) break;
          D(prev => prev && ({
            ...prev,
            notifications: prev.notifications.map(x =>
              x.id === id ? { ...x, read: value } : x)
          }));
        } catch (e) {
          if (version !== request.current) break;
          if (e.status === 401) {
            D(null);
            await logout();
            return;
          }
          failed++;
        }
      }
      if (failed) setNotice("Certaines modifications ont échoué. Réessayez.");
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }
  async function refresh() {
    if (writing.current) return;
    setError("");
    setNotice("");
    if (session.demo) {
      N(new Date());
      return;
    }
    const id = ++request.current;
    B(true);
    try {
      const d = await load(session);
      if (request.current === id) D(d);
    } catch (e) {
      if (request.current !== id) return;
      if (e.status === 401) {
        D(null);
        await logout();
        return;
      }
      setError(e.message || "Chargement impossible.");
    } finally {
      if (request.current === id) B(false);
    }
  }
  useEffect(() => {
    refresh();
    const t = setInterval(() => N(new Date()), 30000);
    return () => {
      clearInterval(t);
      request.current++;
    };
  }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (name === "Accueil") return false;
      go("Accueil");
      return true;
    });
    return () => sub.remove();
  }, [name]);
  const count =
    data?.notifications?.filter((x) => !read.includes(x.id)).length || 0;
  return (
    <View style={{ flex: 1 }}>
      <Row style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
        {name === "Accueil" ? (
          <I n="book-open" size={24} c={green} />
        ) : (
          <Tap
            label="Retour"
            onPress={() => (go("Accueil"))}
            style={s.icon}
          >
            <I n="arrow-left" />
          </Tap>
        )}
        <T b size={20} style={{ flex: 1 }}>
          {name === "Accueil" ? "StudyHub" : name}
        </T>
        {session.demo ? (
          <T color={green} b size={13}>
            Démo
          </T>
        ) : (
          <Tap label="Actualiser" onPress={refresh} style={s.icon}>
            <I n="refresh-cw" size={17} />
          </Tap>
        )}
        {name !== "Notifications" && (
          <Tap
            label={"Notifications, " + count + " non lues"}
            style={s.icon}
            onPress={() => go("Notifications")}
          >
            <I n="bell" />
            {count > 0 && (
              <View
                style={{
                  backgroundColor: "#D65E38",
                  width: 9,
                  height: 9,
                  borderRadius: 6,
                  position: "absolute",
                  right: 9,
                  top: 8,
                }}
              />
            )}
          </Tap>
        )}
      </Row>
      {error ? (
        <View style={{ flex: 1, padding: 20, justifyContent: "center", gap: 14 }}>
          <Empty message={error} />
          <Button light onPress={refresh}>Réessayer</Button>
          <Button onPress={logout}>Se déconnecter</Button>
        </View>
      ) : !data ? (
        <View style={{ flex: 1, justifyContent: "center" }}>
          <ActivityIndicator color={green} />
        </View>
      ) : (
        <Enter key={name} style={{ flex: 1 }}>
          <ScrollView
            refreshControl={
              session.demo ? undefined : (
                <RefreshControl refreshing={busy} onRefresh={refresh} />
              )
            }
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: 20,
              gap: 14,
              paddingBottom: 36,
              width: "100%",
              maxWidth: 670,
              alignSelf: "center",
            }}
          >
            {issue ? (
              <>
                <Empty message={issue} />
                <Button light onPress={refresh}>
                  Réessayer
                </Button>
              </>
            ) : (
              <Screen {...{ data, initial, now, go, mark, read, logout, notice, saving: saving || busy }} />
            )}
          </ScrollView>
        </Enter>
      )}
      {data && !error && (
        <Row
          style={{
            backgroundColor: "white",
            borderTopColor: line,
            borderTopWidth: 1,
            paddingVertical: 9,
            gap: 0,
          }}
        >
          {Object.entries(tabs).map(([k, icon]) => (
            <Pressable
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected: k === name }}
              onPress={() => go(k)}
              style={{
                flex: 1,
                alignItems: "center",
                gap: 5,
                paddingVertical: 4,
              }}
            >
              <I n={icon} c={k === name ? green : muted} size={21} />
              <T b={k === name} color={k === name ? green : muted} size={11}>
                {k}
              </T>
            </Pressable>
          ))}
        </Row>
      )}
    </View>
  );
}
export default function App() {
  const [session, set] = useState(null);
  const [restoring, setRestoring] = useState(true);
  const [problem, setProblem] = useState("");
  const motion = useMotion();

  useEffect(() => {
    let active = true;
    getToken().then(token => {
      if (active && token) set({ token });
    }).catch(() => {
      if (active) setProblem("Lecture de la session impossible.");
    }).finally(() => {
      if (active) setRestoring(false);
    });
    return () => { active = false; };
  }, []);

  async function start(next) {
    if (!next.demo) {
      try { await saveToken(next.token); }
      catch { throw Error("Enregistrement de la session impossible."); }
    }
    setProblem("");
    set(next);
  }
  async function logout() {
    set(null);
    setRestoring(true);
    try {
      await clearToken();
      setProblem("");
    } catch {
      setProblem("Suppression du jeton impossible. Réessayez avant de fermer.");
    } finally {
      setRestoring(false);
    }
  }
  return (
    <SafeAreaProvider>
      <Motion.Provider value={motion}>
        <SafeAreaView style={{ backgroundColor: paper, flex: 1 }}>
          <StatusBar style="dark" />
          {restoring ? (
            <View style={{ flex: 1, justifyContent: "center" }}>
              <ActivityIndicator color={green} />
            </View>
          ) : problem ? (
            <View style={{ flex: 1, padding: 22, gap: 14, justifyContent: "center" }}>
              <Empty message={problem} />
              <Button onPress={logout}>Effacer la session locale</Button>
            </View>
          ) : session ? (
            <Portal session={session} logout={logout} />
          ) : (
            <LoginScreen start={start} />
          )}
        </SafeAreaView>
      </Motion.Provider>
    </SafeAreaProvider>
  );
}
