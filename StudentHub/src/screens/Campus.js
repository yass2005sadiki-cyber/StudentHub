import React, { useState } from "react";
import { View, TextInput, ScrollView, Pressable } from "react-native";
import {
  T,
  I,
  Row,
  Card,
  Title,
  Button,
  Empty,
  Tap,
  Enter,
  s,
  Orbit,
  green,
  ink,
  mint,
  muted,
  line,
} from "../components/ui";
import { shift, key, dateText, mean } from "../services/data";
const short = (d) => dateText(d, { weekday: "short" }).replace(".", "");
function Choices({ items, value, set }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 7 }}
    >
      {items.map((x) => (
        <Tap
          key={x}
          onPress={() => set(x)}
          style={{
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderRadius: 24,
            backgroundColor: x === value ? ink : "white",
          }}
        >
          <T b size={14} color={x === value ? "white" : muted}>
            {x}
          </T>
        </Tap>
      ))}
    </ScrollView>
  );
}
function Hero({ caption, children, detail }) {
  return (
    <View
      style={{
        backgroundColor: ink,
        borderRadius: 24,
        overflow: "hidden",
        padding: 21,
        gap: 9,
      }}
    >
      <Orbit />
      <T color={mint} size={13} b>
        {caption}
      </T>
      <T size={30} color="white" b>
        {children}
      </T>
      <T color="#DFEBF6">{detail}</T>
    </View>
  );
}
const stamp = (d) =>
  d ? dateText(new Date(d.length === 10 ? d + "T12:00:00" : d)) : "";
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function matches(data, course, day) {
  return data.demo === false
    ? course.weekday === weekdays[day.getDay()]
    : course.date === key(day);
}
export function Home({ data: d, go, now }) {
  const upcoming = d.demo === false
    ? Array.from({length: 8}, (_, i) => shift(now, i)).flatMap(day =>
        d.timetable.filter(c => matches(d, c, day)).map(c => ({...c, date: key(day)})))
    : d.timetable;
  const next = upcoming
    .filter((c) => new Date(c.date + "T" + c.end) > now)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))[0];
  const today = next?.date === key(now);
  const current = today && new Date(next.date + "T" + next.start) <= now;
  const n = d.absences.filter((a) => a.justified === false).length;
  return (
    <>
      <T color={muted}>
        {dateText(now, { weekday: "long", day: "numeric", month: "long" })}
      </T>
      <T size={31} b>
        Bonjour, {d.user.name.split(" ")[0]}
      </T>
      {next ? (
        <Tap onPress={() => go("Planning", next.date)}>
          <Hero
            caption={current ? "EN COURS" : "PROCHAIN COURS"}
            detail={[next.kind, next.room, next.teacher]
              .filter(Boolean)
              .join("   ·   ")}
          >
            {next.subject}
          </Hero>
          <Row
            style={{
              backgroundColor: mint,
              marginHorizontal: 11,
              borderBottomLeftRadius: 17,
              borderBottomRightRadius: 17,
              padding: 14,
            }}
          >
            <I n="clock" size={17} />
            <T b size={14} style={{ flex: 1 }}>
              {today ? "Aujourd’hui" : stamp(next.date)} {next.start} –{" "}
              {next.end}
            </T>
            <I n="arrow-up-right" />
          </Row>
        </Tap>
      ) : (
        <Empty message={d.issues?.timetable || "Aucun cours à venir."} />
      )}
      <Title>Mon espace</Title>
      <Card>
        {[
          [
            "Notes",
            "bar-chart-2",
            d.issues?.grades ? "—" : d.demo === false ? d.grades.length + (d.grades.length === 1 ? " note" : " notes") : d.grades.length ? mean(d.grades) + " / 20" : "—",
          ],
          [
            "Absences",
            "user-check",
            d.issues?.absences ? "—" : n + " à justifier",
          ],
          ["Notifications", "bell", ""],
        ].map(([name, icon, value], i) => (
          <Tap key={name} onPress={() => go(name)}>
            <Row style={[i > 0 ? s.divider : null, { paddingBottom: 4 }]}>
              <View
                style={[
                  s.icon,
                  { backgroundColor: ["#E6F1FF", "#FFEAE2", "#EEE9FE"][i] },
                ]}
              >
                <I n={icon} />
              </View>
              <T style={{ flex: 1 }} b>
                {name}
              </T>
              <T color={muted} size={13}>
                {value}
              </T>
              <I n="chevron-right" c={muted} size={16} />
            </Row>
          </Tap>
        ))}
      </Card>
      <Title>Dernière annonce</Title>
      {d.announcements[0] ? (
        <Tap onPress={() => go("Annonces")}>
          <Article item={d.announcements[0]} compact />
        </Tap>
      ) : (
        <Empty message={d.issues?.announcements || "Aucune annonce."} />
      )}
    </>
  );
}
export function Planning({ data, initial, now }) {
  const [day, set] = useState(initial ? new Date(initial + "T12:00:00") : now);
  const monday = shift(day, -((day.getDay() + 6) % 7));
  const rows = data.timetable
    .filter((c) => matches(data, c, day))
    .sort((a, b) => a.start.localeCompare(b.start));
  return (
    <>
      <Row style={s.spread}>
        <Tap
          label="Semaine précédente"
          onPress={() => set(shift(day, -7))}
          style={s.icon}
        >
          <I n="chevron-left" />
        </Tap>
        <T b>{dateText(day, { month: "long", year: "numeric" })}</T>
        <Tap
          label="Semaine suivante"
          onPress={() => set(shift(day, 7))}
          style={s.icon}
        >
          <I n="chevron-right" />
        </Tap>
      </Row>
      <Row style={{ gap: 3 }}>
        {Array.from({ length: 7 }, (_, i) => shift(monday, i)).map((x) => {
          const active = key(day) === key(x);
          return (
            <Pressable
              key={key(x)}
              accessibilityRole="button"
              accessibilityLabel={dateText(x)}
              accessibilityState={{ selected: active }}
              onPress={() => set(x)}
              style={{
                flex: 1,
                alignItems: "center",
                paddingVertical: 12,
                gap: 6,
                backgroundColor: active ? ink : "white",
                borderRadius: 15,
              }}
            >
              <T color={active ? mint : muted} size={12}>
                {short(x).slice(0, 2)}
              </T>
              <T b color={active ? "white" : ink}>
                {x.getDate()}
              </T>
              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: data.timetable.some((c) => matches(data, c, x))
                    ? active
                      ? mint
                      : green
                    : "transparent",
                }}
              />
            </Pressable>
          );
        })}
      </Row>
      <Row style={s.spread}>
        <T b>{dateText(day, { weekday: "long", day: "numeric" })}</T>
        <Tap onPress={() => set(now)} style={{ paddingVertical: 12 }}>
          <T b color={green}>
            Aujourd’hui
          </T>
        </Tap>
      </Row>
      <Enter key={key(day)} style={{ gap: 14 }}>
        {!rows.length && <Empty message="Aucun cours prévu pour cette date." />}
        {rows.map((c, i) => (
          <Row key={i} style={{ alignItems: "flex-start" }}>
            <View style={{ paddingTop: 13 }}>
              <T b>{c.start}</T>
              <T color={muted} size={13}>
                {c.end}
              </T>
            </View>
            <Card
              style={{
                flex: 1,
                borderLeftWidth: 4,
                borderLeftColor: ["#26A883", "#718BDB", "#EA9769"][i % 3],
              }}
            >
              <T color={green} b size={12}>
                {[c.kind, c.room].filter(Boolean).join("  ·  ")}
              </T>
              <T b size={18}>
                {c.subject}
              </T>
              <T color={muted}>{c.teacher || "Enseignant non renseigné"}</T>
            </Card>
          </Row>
        ))}
      </Enter>
    </>
  );
}
export function Grades({ data }) {
  const [value, set] = useState("Tous");
  if (data.demo === false) {
    const count = data.grades.length;
    return (
      <Enter style={{gap: 12}}>
        <Hero caption="RÉSULTATS ACADÉMIQUES" detail="Évaluations disponibles">
          {count + (count === 1 ? " note" : " notes")}
        </Hero>
        {!count && <Empty message="Aucune note publiée." />}
        {data.grades.map(x => (
          <Card key={x.id}>
            <Row>
              <T b style={{flex: 1}}>{x.subject}</T>
              <T b size={19}>{x.score == null ? "—" : String(x.score).replace(".", ",")}</T>
            </Row>
            <T color={muted} size={13}>
              {[x.evaluationType, stamp(x.date), x.academicYear].filter(Boolean).join(" · ")}
            </T>
          </Card>
        ))}
      </Enter>
    );
  }
  const list = data.grades.filter(
    (x) => value === "Tous" || x.semester === value,
  );
  return (
    <>
      <Choices
        items={["Tous", ...new Set(data.grades.map((x) => x.semester))]}
        value={value}
        set={set}
      />
      <Enter key={value} style={{ gap: 12 }}>
        <Hero
          caption="MOYENNE PONDÉRÉE"
          detail={list.length + " notes publiées"}
        >
          {mean(list)} / 20
        </Hero>
        {!list.length && <Empty message="Aucune note publiée." />}
        {list.map((x, i) => (
          <Card key={i}>
            <Row>
              <T b style={{ flex: 1 }}>
                {x.subject}
              </T>
              <T size={19} b>
                {String(x.score).replace(".", ",")}
              </T>
            </Row>
            <View style={{ height: 6, borderRadius: 5, backgroundColor: line }}>
              <View
                style={{
                  backgroundColor: x.score >= 10 ? "#209775" : "#D67948",
                  height: 6,
                  borderRadius: 5,
                  width: 5 * x.score + "%",
                }}
              />
            </View>
            <T color={muted} size={13}>
              {x.semester} · Coefficient {x.weight}
            </T>
          </Card>
        ))}
      </Enter>
    </>
  );
}
export function Absences({ data }) {
  const [value, set] = useState("Toutes");
  const list = data.absences.filter(
    (x) => value === "Toutes" || x.justified === (value === "Justifiées"),
  );
  const known = list.filter(x => Number.isFinite(x.minutes));
  const total = known.reduce((sum, x) => sum + x.minutes, 0);
  const missing = list.length - known.length;
  return (
    <>
      <Hero caption="MES ABSENCES" detail={missing
        ? "Durées connues uniquement · " + missing + " sans durée"
        : "Durée cumulée de la sélection"}>
        {missing && !known.length ? "—" : Math.floor(total / 60) + " h" +
          (total % 60 ? " " + (total % 60) + " min" : "")}
      </Hero>
      <Choices items={["Toutes", "À justifier", "Justifiées"]} value={value} set={set} />
      <Enter key={value} style={{gap: 12}}>
        {!list.length && <Empty message="Aucune absence dans cette catégorie." />}
        {list.map((x,i) => (
          <Card key={x.id ?? i}>
            <T b size={17}>{x.subject}</T>
            <T color={muted}>
              {stamp(x.date) || "Date inconnue"} · {x.minutes == null ? "Durée inconnue" : x.minutes + " min"}
            </T>
            <T b color={x.justified == null ? muted : x.justified ? green : "#A64424"}>
              {x.justified == null ? "Statut non renseigné" : x.justified ? "Justifiée" : "À justifier"}
            </T>
            {x.justification ? <T color={muted} size={13}>Motif : {x.justification}</T> : null}
          </Card>
        ))}
      </Enter>
    </>
  );
}
function Article({ item, compact = false }) {
  return (
    <Card>
      <T color={green} size={13} b>
        {item.author || "StudyHub"} · {stamp(item.createdAt)}
      </T>
      <T b size={18}>
        {item.title}
      </T>
      {!compact && <T color={muted}>{item.content}</T>}
    </Card>
  );
}
export function News({ data }) {
  const [q, set] = useState("");
  const rows = data.announcements.filter((a) =>
    (a.title + " " + a.content).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <Row style={s.field}>
        <I n="search" />
        <TextInput
          style={s.input}
          value={q}
          onChangeText={set}
          placeholder="Rechercher une annonce"
          placeholderTextColor={muted}
          clearButtonMode="while-editing"
        />
      </Row>
      <T color={muted} size={13}>
        {rows.length + (rows.length === 1 ? " annonce" : " annonces")}
      </T>
      {rows.map((a) => (
        <Article key={a.id} item={a} />
      ))}
      {!rows.length && (
        <Empty
          message={q.trim() ? "Aucun résultat." : "Aucune annonce pour le moment."}
        />
      )}
    </>
  );
}
export function Alerts({ data, read, mark, go, notice, saving }) {
  const unread = data.notifications.filter(x => !read.includes(x.id));
  if (!data.notifications.length) return <Empty message="Aucune notification." />;
  return (
    <>
      {notice ? <Empty message={notice} /> : null}
      {unread.length > 0 && (
        <Button light disabled={saving} onPress={() => mark(unread.map(x => x.id))}>
          {saving ? "Mise à jour…" : "Tout marquer comme lu"}
        </Button>
      )}
      {data.notifications.map(x => {
        const seen = read.includes(x.id);
        return (
          <Card key={x.id}>
            <Tap disabled={saving} onPress={() => {
              if (!seen) mark([x.id]);
              if (data.demo !== false && ["Notes","Absences","Planning","Annonces"].includes(x.target))
                go(x.target);
            }}>
              <Row>
                <I n={seen ? "check-circle" : "bell"} c={green} />
                <T style={{flex: 1}} b={!seen}>{x.title}</T>
              </Row>
              <T style={{marginTop: 8}} color={muted}>{x.detail}</T>
            </Tap>
            <Row style={s.spread}>
              <T size={13} color={muted}>{stamp(x.createdAt)}</T>
              <Tap disabled={saving} onPress={() => mark([x.id], !seen)} style={{paddingVertical: 9}}>
                <T color={green} size={13} b>{seen ? "Marquer comme non lue" : "Marquer comme lue"}</T>
              </Tap>
            </Row>
          </Card>
        );
      })}
    </>
  );
}
export function Profile({ data: { user: u }, logout }) {
  return (
    <>
      <Hero
        caption="ESPACE ÉTUDIANT"
        detail={u.program || "Formation non renseignée"}
      >
        {u.name}
      </Hero>
      <Card>
        {[
          ["Matricule", u.code],
          ["Adresse e-mail", u.email],
          u.group ? ["Groupe", u.group] : ["Année universitaire", u.academicYear],
        ].map(([k, v]) => (
          <View key={k} style={{ gap: 5, paddingVertical: 6 }}>
            <T size={13} color={muted}>
              {k}
            </T>
            <T b>{v || "Non renseigné"}</T>
          </View>
        ))}
      </Card>
      <Button onPress={logout}>Se déconnecter</Button>
    </>
  );
}
