# Lost & Found — Citywide

> **"People who lose belongings in the city struggle to find them, so I built a Lost & Found web app with AI matching to help."**

A full-stack citywide lost-and-found registry built with **MongoDB Atlas**, **Hono on Cloudflare Workers**, **React (Vite)**, and **Cloudflare Workers AI**.

---

## Live Links

- **Live Frontend:** `<add-your-vercel-or-cloudflare-pages-url>`
- **Live Backend API:** `<add-your-cloudflare-worker-url>`
- **GitHub Repository:** `https://github.com/Burhan-ud-deen/Lost-Found-`

---

## 1. The Problem

When people lose everyday essentials—phones, CNICs, student ID cards, wallets, or keys—in busy city spots (buses, campuses, markets, or cafes), there is no single trusted place to report or search for them. Reports get buried in scattered WhatsApp groups, Facebook posts, and physical notice boards, and honest finders have no easy way to locate the real owner.

## 2. Who Faces It

- **Commuters, students, and shoppers** who misplace belongings across city neighbourhoods and transit stops.
- **Honest finders, shopkeepers, and campus/security staff** who find unattended items and want a safe, central way to return them.

## 3. How the App Solves It

Lost & Found Citywide brings all lost and found reports into one searchable, mobile-friendly registry:

- **Authentication & Privacy:** Users sign up and log in using `bcryptjs`-hashed passwords and `HS256` JWTs. Contact information is hidden from public visitors and shown only to authenticated users.
- **Full CRUD on 2 MongoDB Collections:**
  - `users`: Signup, login, view profile, update profile/password, and delete account.
  - `items`: Post lost/found reports, browse & filter (`type`, `category`, `area`, `status`, `q`), view details, edit or mark as returned (owner-only), and delete (owner-only).
- **Input Validation & Clear Errors:** Every route validates required fields, email format, password length (`>= 8`), allowed types/categories/statuses, past-or-today dates, and valid MongoDB `ObjectId`s, returning `{ error: "..." }` with proper HTTP status codes (`400`, `401`, `403`, `404`, `409`).
- **6 Responsive Screens:**
  1. **Browse (`/`)** — Hero quick-actions + live search and filters (`type`, `category`, `area`, `status`).
  2. **Log In / Sign Up (`/login`, `/signup`)** — Tabbed authentication with client and server validation.
  3. **Report / Edit Item (`/report`, `/items/:id/edit`)** — Unified form for lost and found reports.
  4. **Item Detail + AI Match (`/items/:id`)** — Full item view, gated contact details, owner actions, and the **Find Possible Matches** AI button.
  5. **My Reports (`/my-reports`)** — Manage your posted reports, toggle `Open` / `Returned`, and jump to AI matches.
  6. **Profile (`/profile`)** — Update account details/password or delete your account.

---

## 4. Tech Stack

- **Database:** MongoDB Atlas (free tier, `mongodb` Node driver)
- **Backend:** Hono on Cloudflare Workers (`nodejs_compat`, `bcryptjs`, `hono/jwt`, `hono/cors`)
- **Frontend:** React 18 + Vite + React Router (`react-router-dom`)
- **AI:** Cloudflare Workers AI (`@cf/meta/llama-3.1-8b-instruct`)

---

## 5. How the AI Feature Works (`POST /api/ai/match`)

On any item detail page, logged-in users can click **Find Possible Matches**:

1. **Pre-filtering in MongoDB:** The Worker loads the target item and queries MongoDB for up to 10 recent `open` reports of the **opposite type** (`lost` ↔ `found`) in the **same category**. This keeps prompts small, fast, and focused.
2. **Privacy Protection:** Private fields like `contact` and `ownerId` are stripped before sending item summaries to the AI model.
3. **Structured Scoring:** The Worker calls `c.env.AI.run("@cf/meta/llama-3.1-8b-instruct", ...)` instructing it to compare title, color, brand, area, landmark, date, and description and return **only** a JSON array: `[{ id, score, reason }]`.
4. **Defensive Parsing:** Code fences or stray text are stripped before `JSON.parse`, candidate IDs are verified against the pre-filtered database results, and malformed or gibberish inputs gracefully return `"No confident matches found"` instead of crashing.

---

## 6. Project Structure

```text
.
├── .env.example                 # Environment variable names (no secrets)
├── .gitignore
├── server/                      # Hono backend for Cloudflare Workers
│   ├── wrangler.toml            # Workers config (nodejs_compat + [ai] binding)
│   ├── package.json
│   └── src/
│       ├── index.js             # Hono app, CORS, health check, route mounting
│       ├── db.js                # MongoDB Atlas connection helper
│       ├── middleware/auth.js   # JWT requireAuth & optionalAuth middleware
│       ├── utils/validate.js    # Input validation & sanitization helpers
│       └── routes/
│           ├── auth.js          # POST /api/auth/signup, /api/auth/login
│           ├── items.js         # Full CRUD for items collection
│           ├── users.js         # Full CRUD for users collection (/api/users/me)
│           └── ai.js            # POST /api/ai/match (Workers AI)
├── client/                      # React + Vite frontend
│   ├── package.json
│   ├── index.html
│   └── src/
│       ├── lib/api.js           # Fetch wrapper with JWT + VITE_API_URL
│       ├── context/AuthContext.jsx
│       ├── components/          # Navbar, ItemCard, ProtectedRoute
│       └── pages/               # Browse, Auth, Report, ItemDetail, MyReports, Profile
├── site/                        # Earlier static HCI prototype (kept for reference)
└── docs/                        # Design specs, UCD research, and prototype screenshots
```

---

## 7. Screenshots

Prototype design screens from `docs/screenshots/`:

| Home | Item Details |
| --- | --- |
| ![Home](docs/screenshots/home.png) | ![Item Details](docs/screenshots/item-details.png) |

| Search & Filters | Mobile View |
| --- | --- |
| ![Search](docs/screenshots/search.png) | ![Mobile](docs/screenshots/home-mobile.png) |

---

## 8. Run Locally

### Prerequisites
- Node.js (LTS 18+)
- A free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster with Network Access set to `0.0.0.0/0`
- A free [Cloudflare](https://dash.cloudflare.com/) account (for Workers AI & deployment)

### 1. Backend (`/server`)
```bash
cd server
npm install
cp .dev.vars.example .dev.vars
# Edit server/.dev.vars with your MONGODB_URI, JWT_SECRET, and CORS_ORIGIN=http://localhost:5173
npm run dev
```
The Worker API runs at `http://localhost:8787`. Verify database connectivity at `GET http://localhost:8787/api/health`.

### 2. Frontend (`/client`)
```bash
cd client
npm install
cp .env.example .env
# Ensure client/.env has VITE_API_URL=http://localhost:8787
npm run dev
```
The React app runs at `http://localhost:5173`.

---

## 9. Deploy to Production

### Backend (Cloudflare Workers)
```bash
cd server
npx wrangler login
npx wrangler secret put MONGODB_URI
npx wrangler secret put JWT_SECRET
npx wrangler secret put CORS_ORIGIN   # e.g. https://your-app.pages.dev
npm run deploy
```

### Frontend (Cloudflare Pages or Vercel)
- **Root directory:** `client`
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variable:** `VITE_API_URL=https://your-worker.workers.dev`

After deploying the frontend, ensure its live URL is included in `CORS_ORIGIN` on the Worker.
