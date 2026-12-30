<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="client/public/logo-dark.svg" />
    <img src="client/public/logo.svg" alt="MIV Hub" width="300" />
  </picture>

  <h3>Tous les cours du Master Informatique Visuelle de l'USTHB, au même endroit</h3>

  <p>Chapitres, TD, TP, examens, assistant IA et tableau blanc partagé, en français et en anglais.</p>

  <p><strong><a href="https://miv-hub.vercel.app">Ouvrir le site</a></strong> · <a href="docs/demo.mp4">Voir la démo en HD</a> · <a href="#démarrage-rapide">Installer le projet</a></p>

  <a href="docs/demo.mp4"><img src="docs/demo.webp" alt="Démo de MIV Hub : modules, recherche, PDF ouvert dans la page, mode sombre, écriture au crayon sur le tableau blanc, clé IA" width="820" /></a>

  <p>24 modules · 13 unités · 112 chapitres · 120 crédits · 1428 heures</p>
</div>

## Qu'est-ce que MIV Hub ?

MIV Hub rassemble les cours des 4 semestres du **Master Informatique Visuelle** de l'**USTHB** : pour chaque module, son programme, ses documents, ses échéances et la progression de l'étudiant. C'est un projet étudiant, non officiel.

Le programme vient des documents de la faculté : la
[fiche technique](https://finfo.usthb.dz/storage/disk/FichTechniqueMIV2021-1.pdf) et le
[cahier des charges](https://finfo.usthb.dz/storage/disk/Master-academique-MIV-2020FINAL_num.pdf).

## Aperçu

| Les documents s'ouvrent dans la page | Mode sombre |
|:---:|:---:|
| <img src="docs/lecteur.webp" alt="Un cours en PDF ouvert par-dessus la page" width="410" /> | <img src="docs/sombre.webp" alt="Page d'accueil en mode sombre" width="410" /> |

<div align="center">
  <img src="docs/mobile.webp" alt="Page d'accueil sur téléphone" width="240" />
  &nbsp;&nbsp;&nbsp;
  <img src="docs/mobile-pdf.webp" alt="Un cours en PDF lu sur téléphone" width="240" />
</div>

## Fonctionnalités

### Les cours
- **Lecture sans quitter le site** : PDF, Word, PowerPoint et Google Drive s'ouvrent par-dessus la page. Le lecteur PDF marche aussi sur téléphone.
- **Documents classés** : cours, TD, TP, examens, enregistrements et liens de référence, par module et par chapitre.
- **Recherche en direct** par code, titre, résumé, enseignant ou chapitre, et **dans le texte des PDF** : le résultat s'ouvre à la bonne page.
- **Un lien par module** (`/m/ALGC`), avec son propre titre dans WhatsApp et Discord.
- **Participation des étudiants** : proposer un document, signaler un lien mort.

### Le suivi
- **Progression** par chapitre, par module et par semestre, avec signets et notes personnelles.
- **Reprise de lecture** : chaque PDF se rouvre à la dernière page lue.
- **Échéances** : dates officielles et rappels personnels dans une seule liste, à ajouter à Google Agenda ou au calendrier du téléphone.
- **Calcul de moyenne** avec les coefficients officiels, et la note à obtenir à l'examen.
- **Compte étudiant** pour retrouver le tout sur chacun de ses appareils.

### Le tableau blanc (`/draw`)
- L'éditeur **Excalidraw** complet : crayon, formes, bibliothèques, diagrammes Mermaid, palette de commandes.
- **À plusieurs en direct**, avec des liens de partage chiffrés.
- **Hors ligne** après une première visite, et installable comme une application.

### L'assistant IA
- Il répond à partir des PDF du module, crée un **quiz et des fiches** pour chaque chapitre, et transforme aussi un texte en diagramme ou un croquis en page web.
- **Chacun utilise sa propre clé** : ChatGPT, Claude, Gemini, Mistral, Groq, Grok, DeepSeek, Perplexity ou OpenRouter. Le service est reconnu automatiquement ; la clé reste dans le navigateur et n'est jamais enregistrée sur le serveur.

### L'administration (`/admin`)
- Gestion des ressources, des chapitres, des dates d'examen et des semestres visibles, avec envoi de fichiers.
- Réponse aux documents proposés et aux liens signalés.
- « Lire les documents » prépare la recherche dans les PDF déjà en ligne ; les nouveaux sont lus à l'ajout.

## Comment ça marche

```mermaid
flowchart LR
  P[Programme officiel] -->|seed| DB[(Neon Postgres)]
  DB <--> API[API Express]
  API <--> S[Site React]
  B[(Vercel Blob<br>documents)] --> S
  B --> API
  API <-->|clé de l'utilisateur| IA[Service d'IA au choix]
```

Le programme est décrit dans `server/src/curriculum.js`, puis copié dans la base par `npm run seed`. `client/src/lib/documents.js` choisit comment chaque document s'ouvre :

| Document | Ouverture |
|---|---|
| PDF | [PDF.js](https://mozilla.github.io/pdf.js/), qui retient la page |
| Word, PowerPoint, Excel | Visionneuse Microsoft Office |
| Fichier ou dossier Google Drive | Aperçu Google Drive |
| ZIP | Téléchargement direct |
| Autre site | Nouvel onglet, car la plupart refusent d'être intégrés |

## Stack technique

| Couche        | Technologie |
|---------------|-------------|
| **Frontend**  | React 18, Vite 6, Tailwind CSS 3, Framer Motion 11, React Router 7 |
| **Tableau blanc** | Excalidraw 0.18 |
| **Lecteur PDF** | PDF.js 6 |
| **Backend**   | Node.js 22+, Express 4 (ES modules), JWT (jsonwebtoken), bcryptjs |
| **Base de données** | Neon Postgres (serverless) via `@neondatabase/serverless` |
| **Stockage fichiers** | Vercel Blob CDN |
| **IA**        | Le service de chaque utilisateur, avec sa propre clé API (modèles dans `server/src/providers.js`) |
| **Déploiement** | Vercel (serverless) ou Node standalone (Railway / Render / VPS) |

## Structure du projet

```
miv-hub/
├── api/
│   └── index.js              # Point d'entrée serverless Vercel
├── server/
│   ├── src/
│   │   ├── index.js          # Serveur Express
│   │   ├── app.js            # Routes, middleware, authentification
│   │   ├── db.js             # Schéma Postgres + helpers
│   │   ├── curriculum.js     # Programme officiel (données)
│   │   ├── seed.js           # Peuplement de la base
│   │   ├── assistant.js      # Assistant IA (prompts, Gemini)
│   │   ├── providers.js      # Autres services d'IA
│   │   ├── search.js         # Lecture et recherche dans les PDF
│   │   ├── calendar.js       # Fichier calendrier (.ics)
│   │   └── local-resources.js # Ressources locales
│   ├── public/
│   │   ├── s1/               # Fichiers Semestre 1
│   │   └── s2/               # Fichiers Semestre 2
│   └── .env.example
├── client/
│   ├── src/
│   │   ├── main.jsx          # Point d'entrée React
│   │   ├── App.jsx           # Routes (/, /m/:code, /admin, /draw, *)
│   │   ├── lib/              # API, i18n (FR/EN), documents, progression, notes
│   │   ├── components/       # Header, CourseCard, CourseDetail, PdfPages, etc.
│   │   └── pages/            # Hub.jsx, Admin.jsx, Draw.jsx, NotFound.jsx
│   ├── public/               # Logos, icône, image de partage
│   └── .env.example
├── docs/                     # Vidéo et captures du README
├── vercel.json
└── package.json
```

## Démarrage rapide

### Prérequis

- Node.js 22+
- Une base Neon Postgres (ou toute instance Postgres)
- Un token Vercel Blob (pour l'upload de fichiers)

### Installation

```bash
# 1. Cloner le projet
git clone https://github.com/trrayane/MIV-26.git && cd MIV-26

# 2. Configurer les variables d'environnement
cp server/.env.example server/.env
# Éditer server/.env : DATABASE_URL, BLOB_READ_WRITE_TOKEN, JWT_SECRET, ADMIN_PASSWORD

# 3. Installer les dépendances et seed la base
npm run setup

# 4. Lancer l'API (port 4000)
npm run dev:api

# 5. Lancer le frontend (port 5173)
npm run dev:web
```

Ouvrir [http://localhost:5173](http://localhost:5173) — Vite redirige `/api` vers le port 4000.

### Mode production (serveur unique)

```bash
npm run build     # build le frontend dans client/dist
npm start         # sert l'API + le frontend buildé sur le port 4000
```

## Variables d'environnement

| Variable | Requise | Rôle |
|---|---|---|
| `DATABASE_URL` | Oui | Chaîne de connexion Neon Postgres |
| `BLOB_READ_WRITE_TOKEN` | Oui | Token Vercel Blob |
| `JWT_SECRET` | Oui | Secret pour les tokens JWT |
| `ADMIN_PASSWORD` / `ADMIN_PASSWORD_HASH` | Oui | Mot de passe du panneau admin |
| `CORS_ORIGIN` | Non | Origine CORS autorisée (défaut `*`) |
| `PORT` | Non | Port du serveur (défaut `4000`) |

## Scripts disponibles

| Commande | Description |
|---|---|
| `npm run setup` | Installation complète + seed |
| `npm run dev:api` | API en mode développement |
| `npm run dev:web` | Frontend en mode développement |
| `npm run build` | Build du frontend |
| `npm run start` | Production (API + frontend) |
| `npm run seed` | Peuplement de la base |
| `npm run reset` | Réinitialisation complète (`seed --force`) |
| `npm test --prefix server` | Tests du serveur |
| `node --test client/src/lib/` | Tests du calcul de moyenne et de l'ouverture des documents |

## À propos

Projet étudiant non officiel. Les descriptions, horaires, coefficients et crédits sont repris des documents officiels du programme ; en cas de doute, la [page de la faculté](https://finfo.usthb.dz/pages/Master-Informatique-Visuelle) fait foi. Les cours restent la propriété de leurs auteurs.

<div align="center">
  <p>Fait par <a href="https://github.com/trrayane">Rayane Terki</a>, pour les étudiants du Master Informatique Visuelle de l'USTHB</p>
</div>
