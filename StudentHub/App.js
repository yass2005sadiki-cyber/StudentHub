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
import { demo, load } from "./src/services/data";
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
      name: session.publicOnly ? "Annonces" : "Accueil",
    }),
    [data, D] = useState(() => (session.demo ? demo() : null)),
    [read, mark] = useState([]),
    [busy, B] = useState(false),
    [now, N] = useState(new Date());
  const { name, initial } = route,
    Screen = pages[name],
    issue = data?.issues?.[fields[name]];
  const go = (name, initial) => R({ name, initial });
  const request = useRef(0);
  async function refresh() {
    if (session.demo) {
      N(new Date());
      return;
    }
    const id = ++request.current;
    B(true);
    try {
      const d = await load(session);
      if (request.current === id) D(d);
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
      if (session.publicOnly) {
        logout();
        return true;
      }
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
            onPress={() => (session.publicOnly ? logout() : go("Accueil"))}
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
        {!session.publicOnly && name !== "Notifications" && (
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
      {!data ? (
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
              <Screen {...{ data, initial, now, go, mark, read, logout }} />
            )}
          </ScrollView>
        </Enter>
      )}
      {!session.publicOnly && (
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
  const [session, set] = useState(null),
    motion = useMotion();
  return (
    <SafeAreaProvider>
      <Motion.Provider value={motion}>
        <SafeAreaView style={{ backgroundColor: paper, flex: 1 }}>
          <StatusBar style="dark" />
          {session ? (
            <Portal session={session} logout={() => set(null)} />
          ) : (
            <LoginScreen start={set} />
          )}
        </SafeAreaView>
      </Motion.Provider>
    </SafeAreaProvider>
  );
}
