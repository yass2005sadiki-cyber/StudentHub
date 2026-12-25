export const base = (process.env.EXPO_PUBLIC_API_URL || "")
  .trim()
  .replace(/\/+$/, "");
export const loginPath = process.env.EXPO_PUBLIC_LOGIN_PATH;
export function shift(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}
export function key(d) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function dateText(d, options = { day: "numeric", month: "long" }) {
  return d.toLocaleDateString("fr-FR", options);
}
export function mean(rows) {
  const w = rows.reduce((s, x) => s + x.weight, 0);
  return w
    ? (rows.reduce((s, x) => s + x.score * x.weight, 0) / w)
        .toFixed(2)
        .replace(".", ",")
    : "—";
}
export function demo() {
  const now = new Date();
  const subjects = [
    "Bases de données",
    "Réseaux",
    "Programmation Java",
    "Analyse de données",
    "Anglais technique",
    "Développement mobile",
  ];
  const staff = [
    "N. El Fassi",
    "S. Bennani",
    "I. Haddad",
    "H. Amrani",
    "L. Tahiri",
    "M. Alaoui",
  ];
  const timetable = [];
  for (let i = -30; i < 61; i++) {
    const day = shift(now, i),
      weekday = day.getDay();
    if (!weekday) continue;
    const slots = weekday === 6 ? [0] : weekday % 2 ? [0, 1, 2] : [1, 2, 3];
    slots.forEach((slot, j) => {
      const n = (weekday * 2 + j * 3 + slot) % 6;
      timetable.push({
        date: key(day),
        start: ["08:30", "10:30", "14:00", "16:00"][slot],
        end: ["10:00", "12:00", "15:30", "17:30"][slot],
        subject: subjects[n],
        teacher: staff[n],
        room: ["B 204", "A 107", "Lab 3", "C 102"][slot],
        kind: ["Cours", "TD", "TP"][j],
      });
    });
  }
  return {
    user: {
      name: "Amine",
      email: "amine@example.com",
      program: "Génie informatique",
      code: "STU001",
      group: "Groupe B",
    },
    timetable,
    grades: subjects.map((subject, i) => ({
      subject,
      score: [16, 13.5, 15, 17, 14, 16.5][i],
      weight: [3, 2, 3, 2, 1, 3][i],
      semester: i < 4 ? "S1" : "S2",
    })),
    absences: [
      {
        subject: subjects[1],
        date: key(shift(now, -(now.getDay() + 3))),
        justified: false,
        minutes: 90,
      },
      {
        subject: subjects[0],
        date: key(shift(now, -(now.getDay() + 10))),
        justified: true,
        minutes: 90,
      },
    ],
    announcements: [
      {
        id: "a",
        title: "Atelier mobile au Lab 3",
        content:
          "La prochaine séance de développement mobile se tiendra au Lab 3. Pensez à charger votre téléphone et à installer Expo Go avant le cours.",
        createdAt: now.toISOString(),
        author: "Département informatique",
      },
      {
        id: "b",
        title: "Ouverture de la bibliothèque",
        content:
          "La salle de lecture reste ouverte le samedi de 9 h à 16 h pendant la période de révision. Présentez votre carte étudiante à l’entrée.",
        createdAt: shift(now, -2).toISOString(),
        author: "Vie du campus",
      },
      {
        id: "c",
        title: "Dépôt des projets de semestre",
        content:
          "Un seul dépôt par groupe. Ajoutez le rapport, le code source sans identifiants et les consignes de lancement.",
        createdAt: shift(now, -4).toISOString(),
        author: "Scolarité",
      },
    ],
    notifications: [
      {
        id: "1",
        title: "Nouvelle note de Java",
        detail: "Votre résultat est disponible.",
        target: "Notes",
      },
      {
        id: "2",
        title: "Changement de salle",
        detail: "Consultez la dernière annonce.",
        target: "Annonces",
      },
      {
        id: "3",
        title: "Justificatif en attente",
        detail: "Une absence reste à justifier.",
        target: "Absences",
      },
    ],
  };
}
async function request(path, token, body) {
  if (!/^https?:\/\/[^/]+/.test(base))
    throw Error("Adresse API à configurer dans le fichier .env.");
  const ctl = new AbortController(),
    t = setTimeout(() => ctl.abort(), 10000);
  try {
    const r = await fetch(base + path, {
      signal: ctl.signal,
      method: body ? "POST" : "GET",
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok)
      throw Error(
        r.status === 401
          ? "Connexion refusée ou session expirée."
          : "Erreur du serveur (" + r.status + ").",
      );
    const json = await r.json();
    if (json.success === false) throw Error("Requête refusée par le serveur.");
    return json.data ?? json;
  } catch (e) {
    if (e.name === "AbortError" || e instanceof TypeError)
      throw Error("Serveur inaccessible. Vérifiez le Wi-Fi et l’adresse API.");
    throw e;
  } finally {
    clearTimeout(t);
  }
}
export async function login(email, password) {
  if (!loginPath)
    throw Error("La connexion attend la route de Yassin. Utilisez la démo.");
  if (!base.startsWith("https://"))
    throw Error("Utilisez une adresse HTTPS pour la connexion étudiante.");
  const r = await request(loginPath, null, { email, password });
  if (!r.token || !r.user) throw Error("Réponse de connexion incomplète.");
  return {
    token: r.token,
    user: {
      ...r.user,
      name: r.user.name || r.user.full_name || "Étudiant",
      code: r.user.student_code || r.user.code,
    },
  };
}
export const paths = {
  announcements: "/api/announcements",
  grades: process.env.EXPO_PUBLIC_GRADES_PATH,
  absences: process.env.EXPO_PUBLIC_ABSENCES_PATH,
  timetable: process.env.EXPO_PUBLIC_TIMETABLE_PATH,
  notifications: process.env.EXPO_PUBLIC_NOTIFICATIONS_PATH,
};
export async function load(session) {
  const result = { user: session.user, issues: {} };
  await Promise.all(
    Object.entries(paths).map(async ([k, path]) => {
      result[k] = [];
      if (session.publicOnly && k !== "announcements") return;
      if (!path) {
        result.issues[k] = "Cette rubrique attend sa route API.";
        return;
      }
      try {
        const rows = await request(path, session.token);
        if (!Array.isArray(rows)) throw Error("Format de réponse inattendu.");
        result[k] = rows
          .filter((x) => x && x.active !== false)
          .map((x, i) => ({ ...x, id: String(x._id ?? x.id ?? i) }));
      } catch (e) {
        result.issues[k] = e.message;
      }
    }),
  );
  return result;
}
