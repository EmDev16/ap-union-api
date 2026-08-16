# AP Union — Express REST API

Een database-driven Node.js & Express REST API gebouwd voor het AP Union netwerk. Deze API biedt volledige CRUD-functionaliteit voor twee entiteiten (**Posts** en **Questions**), inclusief paginering, zoekfunctionaliteit, sortering en geavanceerde inputvalidatie.

---

## Features & Functionele vereisten

- **2 Volledige CRUD interfaces**:
  - **Posts**: Bekijken (lijst + detail), Aanmaken, Bewerken, Verwijderen.
  - **Questions**: Bekijken (lijst + detail met antwoorden), Aanmaken, Bewerken, Verwijderen.
- **Paginering**: Paginering via `limit` en `offset` query parameters.
- **Zoekfunctionaliteit**: Doorzoek de inhoud van posts en vragen via de `search` query parameter.
- **Inputvalidatie**: Strikte controle op lege velden, datatypes en tekengrenzen met `express-validator` (geeft HTTP status `422` bij fouten).
- **Documentatiepagina**: Ingebouwde HTML-documentatie op de root-route (`/`).

---

## Technische Stack

- **Runtime:** Node.js (v20+)
- **Framework:** Express.js
- **Database:** MySQL (gekoppeld aan de AP Union Laravel database)
- **Validatie:** `express-validator`
- **Database Client:** `mysql2/promise`

---

## Installatie & Setup

Volg onderstaande stappen om het project lokaal uit te voeren:

### 1. Repository klonen
```bash
git clone <JOUW_GITHUB_REPOSITORY_URL>
cd ap-union-api
```

### 2. Dependencies installeren
```bash
npm install
```

### 3. Omgevingsvariabelen instellen
Maak een `.env` bestand aan in de rootmap van het project (gebaseerd op `.env.example`):

```env
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=ap_union
```

### 4. Database voorbereiden
Zorg dat je lokale MySQL server draait en dat de `ap_union` database gevuld is met de benodigde tabellen en seed data. Indien je het AP Union Laravel-project gebruikt, voer uit in de Laravel-map:

```bash
php artisan migrate:fresh --seed
```

### 5. API starten
```bash
node index.js
```

De server draait nu op `http://localhost:3000`.

---

## Endpoints & Documentatie

Bij het opstarten van de server kan de volledige endpoint-documentatie direct geraadpleegd worden via de browser:
**`http://localhost:3000/`** (geeft een HTML-documentatiepagina weer)

### Kort overzicht endpoints:

#### Posts (`/posts`)
| Methode | Endpoint | Beschrijving | Query Params / Body |
| :--- | :--- | :--- | :--- |
| **GET** | `/posts` | Lijst van posts ophalen | `search`, `limit`, `offset`, `sort`, `order` |
| **GET** | `/posts/:id` | Detail van één post | — |
| **POST** | `/posts` | Nieuwe post aanmaken | JSON: `user_id`, `content` |
| **PUT** | `/posts/:id` | Bestaande post updaten | JSON: `content` |
| **DELETE** | `/posts/:id` | Post en gerelateerde media verwijderen | — |

#### Questions (`/questions`)
| Methode | Endpoint | Beschrijving | Query Params / Body |
| :--- | :--- | :--- | :--- |
| **GET** | `/questions` | Lijst van vragen ophalen | `search`, `limit`, `offset`, `sort`, `order` |
| **GET** | `/questions/:id` | Detail van één vraag + antwoorden | — |
| **POST** | `/questions` | Nieuwe vraag aanmaken | JSON: `user_id`, `body` |
| **PUT** | `/questions/:id` | Bestaande vraag updaten | JSON: `body`, `is_showcased` |
| **DELETE** | `/questions/:id` | Vraag en antwoorden verwijderen | — |

---

## Projectstructuur

```text
ap-union-api/
├── index.js          # Express app configuratie & routing
├── db.js             # MySQL2 database connectie pool
├── routes/
│   ├── posts.js      # CRUD routes & validatie voor Posts
│   └── questions.js  # CRUD routes & validatie voor Questions
├── public/
│   └── index.html    # Endpoint documentatiepagina
├── .env.example      # Voorbeeld omgevingsvariabelen
├── .gitignore        # Negeert node_modules en .env
├── package.json      # Dependencies en scripts
└── README.md         # Projecthandleiding en informatie
```

---

## Bronvermelding

- **[Express.js Documentatie](https://expressjs.com/)** — Officiële documentatie voor Express routing, middleware handling en static file serving.
- **[express-validator Documentatie](https://express-validator.github.io/docs/)** — Middleware voor de sanitization en validatie van request bodies, parameters en query strings.
- **[mysql2 Documentatie](https://github.com/sidorares/node-mysql2)** — Node.js MySQL client met Promise-ondersteuning.
- **[Twilio API Documentation](https://www.twilio.com/docs/usage/api)** — Inspiratie voor de opbouw en structuur van de HTML-documentatiepagina op de root-route.