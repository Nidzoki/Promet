# Promet

Croatian public transport management system. Migrated from a relational schema to MongoDB as an academic project.

Two independent apps:

| App | Directory | Stack |
|-----|-----------|-------|
| Backend API | `backend/` | Node.js + Express + Mongoose (ES modules) |
| Admin UI | `frontend/` | Vanilla JS + Vite (no framework) |

---

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or newer
- [MongoDB](https://www.mongodb.com/try/download/community) running locally **or** a MongoDB Atlas connection string

---

## Setup & Running

### 1. Clone the repo

```bash
git clone <repo-url>
cd nerelacijske
```

### 2. Configure the backend

```bash
cd backend
cp .env.example .env
```

Open `backend/.env` and set your values:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/promet
JWT_SECRET=change-this-to-a-long-random-secret
JWT_EXPIRES_IN=7d
```

If using Atlas, replace `MONGODB_URI` with your Atlas connection string.

### 3. Install backend dependencies

```bash
# still inside backend/
npm install
```

### 4. Seed the database

**Minimal seed** (fast, enough to log in and explore):

```bash
npm run seed
```

**Large seed** (10 000 passengers, 16 operators, 240 lines, 5 000 rides — takes ~30s):

```bash
npm run seed:large
```

After seeding you can log in with:

| Role | Username / Email | Password |
|------|-----------------|----------|
| Admin | `admin` | `admin` |
| Passenger | `ana.kovac@example.com` | `passenger123` |
| Passenger | `ivan.horvat@example.org` | `passenger123` |

> With `seed:large`, any generated email works as a passenger login. Example: `marko.horvat@example.com` / `passenger123`

### 5. Start the backend

```bash
npm run dev      # auto-reload via nodemon
# or
npm start        # no auto-reload
```

Backend runs at **http://localhost:5000**

### 6. Install frontend dependencies

Open a new terminal:

```bash
cd frontend
npm install
```

### 7. Start the frontend

```bash
npm run dev
```

Frontend runs at **http://127.0.0.1:5173** (Vite default). Open that URL in your browser.

---

## Project Structure

```
nerelacijske/
├── backend/
│   ├── src/
│   │   ├── app.js               # Express app + middleware
│   │   ├── server.js            # HTTP server entry point
│   │   ├── config/database.js   # Mongoose connection
│   │   ├── controllers/         # Route handlers
│   │   ├── middleware/          # Auth, validation
│   │   ├── models/              # Mongoose schemas
│   │   ├── routes/              # Express routers
│   │   ├── utils/
│   │   ├── seed.js              # Minimal seed
│   │   ├── seedLarge.js         # High-volume seed (10k passengers)
│   │   └── seedTest.js          # Fast seed for tests (bcrypt cost 4)
│   └── tests/
│       ├── helpers/             # DB, auth, fixture helpers
│       ├── unit/middleware/     # Pure middleware unit tests
│       └── integration/         # HTTP integration tests (supertest)
└── frontend/
    └── src/
        ├── main.js              # Single-file SPA (~1800 lines)
        └── styles.css
```

---

## Data Model

| Collection | Key fields |
|-----------|-----------|
| **Admin** | `username`, `passwordHash` |
| **Operator** | embeds `drivers[]` and `vehicles[]` as subdocuments |
| **Line** | belongs to one Operator, embeds `stations[]` |
| **Ride** | references `lineId`, `operatorId`, driver and vehicle subdocument `_id` |
| **PassengerAndTickets** | embeds `tickets[]`; each ticket snapshots price at purchase time |
| **TicketType** | `name`, `currentPrice`, `validZone`, `durationMinutes`, `active` |

---

## API Overview

Base URL: `http://localhost:5000/api`

| Route | Auth | Description |
|-------|------|-------------|
| `POST /auth/admin/login` | public | Admin login → JWT |
| `POST /auth/passenger/login` | public | Passenger login → JWT |
| `POST /auth/register` | public | Self-register (status: pending) |
| `GET /auth/me` | passenger | Own profile |
| `GET /operators` | admin | List operators |
| `GET /lines` | public | List lines (`?operatorId=`, `?active=`) |
| `GET /rides` | public | List rides (`?lineId=`, `?operatorId=`) |
| `GET /passengers` | admin | Paginated list (`?page=`, `?limit=`, `?search=`, `?status=`) |
| `GET /ticket-types` | public | List ticket types |
| `GET /tickets` | passenger | Own tickets |
| `POST /tickets` | passenger | Purchase ticket |
| `POST /tickets/:id/activate` | passenger | Activate ticket on a ride |
| `GET /stats/summary` | admin | Fast counts for dashboard |
| `GET /stats/fleet` | admin | Vehicle/driver counts per operator |
| `GET /stats/sales` | admin | Revenue by ticket type |

---

## npm Scripts

### Backend

```bash
npm run dev           # start with nodemon (auto-reload)
npm start             # start without auto-reload
npm run seed          # minimal seed (clears DB first)
npm run seed:large    # high-volume seed — pass URI as arg to override .env:
                      #   node src/seedLarge.js mongodb://127.0.0.1:27017/promet
npm test              # all tests
npm run test:unit     # unit tests only
npm run test:integration  # integration tests (--runInBand, serial)
npm run test:coverage # coverage report
```

### Frontend

```bash
npm run dev     # Vite dev server
npm run build   # production build → dist/
```

---

## Authentication

JWT Bearer tokens. Include in every protected request:

```
Authorization: Bearer <token>
```

Tokens expire in 7 days (configurable via `JWT_EXPIRES_IN`).

---

## Running Tests

Tests use an in-memory MongoDB instance (no external DB needed):

```bash
cd backend
npm test
```

First run downloads the mongodb-memory-server binary (~60MB). Subsequent runs are fast.

```bash
npm run test:unit          # ~30 tests, <1s
npm run test:integration   # ~114 tests, ~10s
```
