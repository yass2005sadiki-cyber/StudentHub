# StudentHub · API mobile

Dans `backend`, utiliser Node 24, `npm ci` pour une nouvelle installation, puis `npm start`. Conserver le .env existant. Sur un nouveau poste, compléter une copie de .env.example avec les paramètres privés. Générer JWT_SECRET avec au moins 32 octets aléatoires et les encoder en hexadécimal. Le serveur vérifie les trois connexions au démarrage. `GET /` et `GET /api/health` sont publics. Le second indique que le processus répond (`{"status":"OK"}`), sans tester les bases en temps réel.

## Intégration Expo

Base locale `http://localhost:5000/api`. Pour l'émulateur Android standard, utiliser `10.0.2.2` à la place de localhost. Sur téléphone, utiliser l'adresse du poste sur un réseau de développement privé. Utiliser HTTPS pour les identifiants et jetons hors test local isolé. Seule l'URL peut figurer dans EXPO_PUBLIC_API_URL.

1. Envoyer `POST /auth/login` avec Content-Type application/json et `{"email":"demo@example.org","password":"<saisie>"}`. Email de 150 caractères maximum, mot de passe non vide de 72 octets UTF-8 maximum. Quota par processus et par IP de 10 requêtes par fenêtre de 15 minutes, succès compris. Prévoir un compteur partagé en déploiement multi-instance.
2. Réponse 200 de forme `{"success":true,"message":"Connexion réussie","token":"<JWT>","student":{"id":"1","full_name":"Exemple","email":"demo@example.org","student_code":"DEMO","program_id":"2","academic_year":"2025-2026"}}`. Conserver le jeton dans Expo SecureStore. Ne jamais journaliser la réponse de connexion.
3. Envoyer `Authorization: Bearer <JWT>` sur toutes les routes ci-dessous. HS256, rôle student, expiration obligatoire, 24 h par défaut. À la déconnexion ou sur 401, effacer le jeton. Pas de renouvellement automatique.
4. Utiliser des chaînes pour les identifiants et décimaux SQL. Dates de cours et évaluations au format SQL, heures HH:mm:ss, dates MongoDB ISO 8601. Gérer les tableaux vides et champs facultatifs nuls.

## Routes privées

Les exemples de données sont fictifs. Une liste répond `{"success":true,"count":1,"data":[...]}`, un détail `{"success":true,"data":{...}}`. Aucun paramètre étudiant à fournir. Les sélections partent du sujet signé et de son profil MySQL courant.

| Méthode et chemin | Contenu de data |
| --- | --- |
| GET /auth/me | Champs student ci-dessus, created_at, program (id, name, description ou null) et modules (id, name, code, academic_year) toutes inscriptions |
| GET /students/:id | Même profil pour son propre ID uniquement |
| GET /grades | Une ligne par évaluation avec id, grade, evaluation_type, evaluation_date, enrollment_id, academic_year, module_id, name, code et arithmetic_mean |
| GET /absences | Groupes par inscription, uniquement avec absences. count totalise les événements |
| GET /timetable | Séances hebdomadaires triées par jour et heure, limitées aux modules inscrits de la filière et de l'année courantes |
| GET /announcements | Annonces actives, plus récentes en premier. Champs _id, title, content, createdAt, active |
| GET /announcements/:id | Une annonce active par ObjectId de 24 caractères hexadécimaux |
| GET /notifications | Filtre facultatif read=true ou read=false. Champs _id, title, content, createdAt, read |
| PATCH /notifications/:id/read | Corps strict `{"read":true}` ou `{"read":false}`. Renvoie le document public mis à jour pour ce destinataire uniquement |
| GET /neo4j/students/graph | Relations directes STUDIES_IN, ENROLLED_IN, STUDIES_WITH. Correspondance du profil par ID et email, sans email dans la sortie |

Aucun coefficient, barème ou poids d'évaluation détecté. arithmetic_mean est la moyenne arithmétique descriptive des notes de la même inscription, arrondie à deux décimales. Ne pas l'afficher comme résultat officiel. Aucune moyenne générale ni aucun taux d'absence sans règle ou dénominateur validé.

Exemples d'éléments des listes absences, timetable et graphe, dans cet ordre

```json
[
  {"enrollment_id":"4","academic_year":"2025-2026","module_id":"7","name":"Analyse","code":"M7","known_hours":2,"missing_durations":0,"justified":0,"unjustified":1,"absences":[{"id":"9","absence_date":"2026-02-02","duration_hours":"2.00","justification":null,"justified":0}]},
  {"id":"5","day_of_week":"Monday","start_time":"09:00:00","end_time":"11:00:00","room":"A","module_id":"7","name":"Analyse","code":"M7","academic_year":"2025-2026","teacher":null},
  {"relationship":"ENROLLED_IN","related":{"id":"7","name":"Analyse","code":"M7"}}
]
```

Une justification de statut null ne compte dans aucune catégorie. Les durées absentes sont dénombrées séparément. Pour les camarades et filières, related contient uniquement id et name.

La collection notifications était vide. Contrat proposé pour un futur producteur interne, sans migration ni création automatique de documents ou d'index — _id ObjectId, studentId chaîne décimale MySQL, title et content chaînes, createdAt Date BSON, read booléen. Aucun envoi push.

Erreurs JSON de forme `{"success":false,"message":"Accès interdit"}`. 400 pour saisie ou JSON invalide, 401 pour identifiants ou jeton refusés, 403 pour rôle ou opération interdite, 404 pour ressource absente ou invisible, 413 au-delà de 16 Kio de JSON, 415 pour encodage non pris en charge, 429 avec Retry-After en secondes, 500 pour erreur interne. La liste de tous les étudiants et les écritures étudiants/annonces sont interdites aux étudiants. Les opérations du personnel sont séparées ci-dessous.

## Vérification

- `npm test` lance des requêtes HTTP sur un port éphémère avec compte bcrypt et stockage simulés, y compris PATCH et panne MySQL.
- `node --test test/local.integration.js` utilise le .env et les deux premiers étudiants locaux, uniquement en lecture. La clé de signature aléatoire reste dans le processus isolé. Le test utilise des mots de passe aléatoires pour vérifier le refus et signe directement les JWT de test pour les lectures.
- Importer StudentHub.postman_collection.json. Après autorisation et initialisation du compte, définir email et password localement dans un environnement privé, sans partage ni export. Lancer la collection dans le Runner. Le jeton et les identifiants déduits restent dans les variables d'exécution. Ignorer les requêtes sans ID disponible. Le PATCH nécessite notificationId et allowWrite=yes, exclusivement après accord sur une notification de test. Désactiver la conservation des réponses.

## Opérations soumises à accord préalable

**Initialisation d'un compte de test.** Faire valider le code étudiant et l'environnement. Les valeurs historiques de STU001 et STU002 sont incompatibles avec bcrypt. Ne pas les convertir en mots de passe. Après accord, générer un mot de passe unique dans un gestionnaire, le lire par saisie masquée dans un utilitaire local sans historique ni arguments de commande. Calculer bcryptjs.hash avec coût 12, vérifier bcryptjs.compare en mémoire. Dans une transaction MySQL, verrouiller la ligne par student_code avec SELECT ... FOR UPDATE, vérifier l'identité et l'état non initialisé puis exécuter `UPDATE students SET password_hash = ? WHERE id = ? AND student_code = ?` avec paramètres liés. Exiger une seule ligne modifiée, vérifier le résultat en mémoire avant COMMIT, sinon ROLLBACK. Tester login puis me sans enregistrer les réponses. Transmettre le secret par canal privé et prévoir sa révocation. Aucun script d'initialisation automatique au démarrage.

**Rotation.** Contrôler régulièrement la longueur et la séparation des secrets locaux. Après validation, inventorier les comptes réels et consommateurs, préparer une sauvegarde protégée et un retour arrière. Créer une valeur longue aléatoire distincte par compte dans un coffre. Changer un compte à la fois via les outils d'administration du moteur, synchroniser les fichiers privés des consommateurs de ce compte, redémarrer les clients et vérifier les connexions et droits minimaux avant de révoquer l'ancien accès. Traiter les comptes administrateurs séparément. Modifier le fichier Compose seul ne renouvelle pas les comptes des volumes existants. Restreindre les ports de développement au poste lorsque possible. Ne versionner ni secrets, ni sauvegardes, ni environnements Postman.

## Enseignants et administrateur

POST /auth/login accepte le champ role parmi student (défaut), teacher et admin. Exemple de corps pour un enseignant

```json
{"email":"enseignant@example.org","password":"<saisie>","role":"teacher"}
```

La réponse contient success, token, role et le profil sous la clé du rôle (teacher ou admin). GET /auth/me retourne success, role et data pour le personnel. Le serveur vérifie les identifiants dans la table du rôle demandé. Les routes réservées aux étudiants restent séparées. Les annonces actives sont lisibles par les trois rôles.

Sous /api/staff, utiliser GET /<ressource> pour la liste, POST /<ressource> pour créer et PATCH /<ressource>/:id pour modifier certains champs. Succès en 201 ou 200 avec success et id. Aucune suppression. Les ID sont des chaînes décimales. Un enseignant accède uniquement aux données de ses modules et à son propre planning. Une écriture hors de ses inscriptions renvoie 404.

| Ressource | Accès enseignant | Champs pour la création |
| --- | --- | --- |
| enrollments | Lecture | Lecture seule pour tous |
| grades | Lecture et écriture | enrollment_id, grade (chaîne décimale), evaluation_type et evaluation_date facultatifs |
| absences | Lecture et écriture | enrollment_id, absence_date, duration_hours (chaîne décimale), justified (booléen), justification facultative |
| modules | Lecture | name, code, program_id, teacher_id |
| timetable | Lecture | module_id, teacher_id, day_of_week (Monday à Saturday), start_time, end_time (HH:mm:ss), room facultatif |
| students | Interdit | full_name, email, password, student_code, program_id, academic_year |
| teachers | Interdit | full_name, email, password |
| programs | Interdit | name, description facultative |

L'administrateur peut lire, créer et modifier ces ressources sauf enrollments. Mot de passe uniquement à la création, minimum 12 caractères et maximum 72 octets. Dates YYYY-MM-DD. Une inscription liée à une note ou absence ne peut être remplacée. Modifier les deux heures ensemble. POST /staff/announcements publie pour tous les étudiants avec title et content, pour enseignant ou administrateur. Les écritures académiques concernent MySQL uniquement, sans synchronisation automatique Neo4j.

Sur un autre environnement, appliquer staff.sql après accord puis provisionner les accès séparément. Sur le poste de développement, .env.staff contient les accès de test locaux en clair. Les transférer dans un coffre privé avant de retirer ce fichier du poste. Ne jamais le partager ou le versionner. Le test de lecture node --test test/staff.integration.js nécessite ce fichier.

## Portail web de test local

Depuis backend, lancer npm run preview avec les trois bases démarrées. Ouvrir http://127.0.0.1:5050/ sur le même poste. Ce processus démarre sa propre instance de l’API. Le frontend Expo reste indépendant.

Choisir le rôle, puis saisir les accès du compte. Les identifiants du personnel sont dans le fichier privé .env.staff. Le navigateur conserve le jeton en mémoire jusqu’au rechargement ou à la déconnexion. Les écritures confirmées sont réelles et concernent les bases configurées dans .env. Les inscriptions restent en lecture seule. Le portail ne supprime aucune ligne. Arrêter le serveur dans son terminal avec Ctrl+C.
