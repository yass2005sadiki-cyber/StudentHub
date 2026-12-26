export const base = (process.env.EXPO_PUBLIC_API_URL || "")
  .trim()
  .replace(/\/+$/, "");
export const loginPath = "/auth/login";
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
export const available = /^https:\/\/[^/]+/i.test(base);
export const paths = {
  grades: "/grades", absences: "/absences", timetable: "/timetable",
  announcements: "/announcements", notifications: "/notifications"
};

async function request(path, token, body, method = body ? "POST" : "GET") {
  if (!available) throw Error("Une adresse API HTTPS est nécessaire pour la connexion.");
  if (!token && path !== loginPath) throw Error("Session absente.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(base + path, {
      method, signal: controller.signal, redirect: "error",
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(body ? { "Content-Type": "application/json" } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    const json = await response.json().catch(() => null);
    if (!response.ok || !json || json.success === false) {
      const status = response.status;
      const message = status === 401 ? (token ? "Session expirée." : "Identifiants refusés.")
        : status === 429 ? "Trop de tentatives. Réessayez plus tard."
        : status === 403 ? "Accès interdit."
        : "Réponse du serveur incorrecte (" + status + ").";
      throw Object.assign(Error(message), { status });
    }
    return json.data ?? json;
  } catch (e) {
    if (e.name === "AbortError" || e instanceof TypeError)
      throw Error("Serveur inaccessible. Vérifiez le réseau et l’adresse API.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

function profile(s) {
  if (s?.id == null) throw Error("Profil étudiant incomplet.");
  return {
    id: String(s.id), name: s.full_name || "Étudiant",
    email: s.email, code: s.student_code, programId: s.program_id,
    program: s.program?.name, academicYear: s.academic_year
  };
}

export async function login(email, password) {
  const r = await request(loginPath, null, { email: email.trim(), password });
  if (!r.token || !r.student) throw Error("Réponse de connexion incomplète.");
  return { token: r.token, user: profile(r.student) };
}

function numeric(value) {
  if (value == null || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalize(type, rows) {
  if (!Array.isArray(rows)) throw Error("Liste attendue.");
  switch (type) {
    case "grades":
      return rows.map(x => ({
        id: String(x.id), subject: x.name, score: numeric(x.grade),
        evaluationType: x.evaluation_type, date: x.evaluation_date,
        academicYear: x.academic_year
      }));
    case "absences":
      return rows.flatMap(group => group.absences.map(x => {
        const hours = numeric(x.duration_hours);
        const status = numeric(x.justified);
        return {
          id: String(x.id), subject: group.name, date: x.absence_date,
          minutes: hours == null ? null : Math.round(hours * 60),
          justified: status === 1 ? true : status === 0 ? false : null,
          justification: x.justification
        };
      }));
    case "timetable":
      return rows.map(x => ({
        id: String(x.id), weekday: x.day_of_week, subject: x.name,
        start: x.start_time.slice(0,5), end: x.end_time.slice(0,5),
        teacher: x.teacher, room: x.room, academicYear: x.academic_year
      }));
    case "announcements":
      return rows.filter(x => x.active !== false).map(x => ({
        id: String(x._id), title: x.title, content: x.content, createdAt: x.createdAt
      }));
    case "notifications":
      return rows.map(x => ({
        id: String(x._id), title: x.title, detail: x.content,
        createdAt: x.createdAt, read: x.read === true
      }));
  }
}

export async function load({ token }) {
  const user = profile(await request("/auth/me", token));
  const data = { user, demo: false, issues: {} };
  await Promise.all(Object.entries(paths).map(async ([name, path]) => {
    try {
      data[name] = normalize(name, await request(path, token));
    } catch (e) {
      if (e.status === 401) throw e;
      data[name] = [];
      data.issues[name] = "Chargement impossible. Réessayez.";
    }
  }));
  return data;
}

export async function setRead(token, id, read) {
  if (!/^[0-9a-f]{24}$/i.test(id)) throw Error("Notification non valide.");
  const item = await request("/notifications/" + id + "/read", token, { read }, "PATCH");
  if (item._id !== id || item.read !== read) throw Error("Modification non confirmée.");
}
