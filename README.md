# CSA Welcome Event & Technology Festival — Telegram Bot + Mini App

A complete **Telegram Bot** and **Telegram Mini App** built for the **Computing Students Association (CSA) — Bahir Dar University** Welcome Event & Technology Festival, in partnership with **Alyah**, **BITTEC**, and co-organizer **Meta Codz** — backed by **Neon Serverless Postgres** (`@neondatabase/serverless`).

---

## Database: Neon Serverless Postgres

- When `DATABASE_URL` (or `POSTGRES_URL`) is set in `.env`, the app connects directly to **Neon Serverless Postgres** over HTTPS via `@neondatabase/serverless` and automatically creates all tables (`projects`, `project_photos`, `votes`, `inquiries`, `settings`) on startup.
- Uploaded project photos are stored in the `project_photos` table in Neon and served from `/api/photos/:id`, so no local disk storage is required when deploying to serverless/cloud hosts.
- If `DATABASE_URL` is omitted locally, it automatically falls back to local SQLite (`data/csa_welcome.sqlite`) for offline development.

---

## Features

### 1. Telegram Bot (Student Q&A & Group Admin Reply Relay)
- **Welcome & Event Menu (`/start`)**: Introduces the event (Date: **January 1, 2027**, Venue: **Kehas Building**, Time: **5:00 – 10:00 Local Time**), launches the Mini App, and links to **CSA** (`https://t.me/computingfca`) and **Meta Codz** (`https://t.me/metaCodz`, LinkedIn).
- **Student Questions & Feedback (`/ask`, `/feedback`, or direct DM)**: Students send questions or feedback in private chat with the bot.
- **Group Forwarding & Admin Reply**:
  1. Add the bot to your CSA Admin/Support Telegram Group.
  2. An admin runs `/setgroup` inside the group.
  3. Every student question or feedback message is forwarded into that group with the student's name and ID.
  4. **Any group admin replies directly to that forwarded message in the group**, and the bot automatically delivers the reply (text or media) back to the student's private chat!
- **Admin Stats (`/stats`)**: View live counts of projects, votes, and pending/answered student inquiries.

### 2. Telegram Mini App
- **🏠 Home Tab**:
  - Event details, activities (Student Project Showcases, VR Experiences, Basketball, Table Tennis, Cup Games, Photo Shoots, Tech Talks, CSA Info Desk), and zoomable event poster.
  - **Meta Codz Co-Organizer Spotlight**: Highlights that **Meta Codz** co-organized the event and hosts a **1-Month (Monthly) Project Showcase & Podcast**, with direct **Join Us** links to Meta Codz Telegram (`https://t.me/metaCodz`), Meta Codz LinkedIn (`https://www.linkedin.com/company/meta-codz`), and CSA Telegram (`https://t.me/computingfca`).
- **💻 Projects & Voting Tab**:
  - Displays all student showcase projects with auto-assigned unique codes (`#001`, `#002`, `#003`, ...), student name(s), project photo, and description.
  - Verified one-vote-per-student voting.
- **🏆 Rankings Tab**:
  - Live leaderboard with vote counts and share bars.
- **🛡️ Separate Admin Page (`/admin`)**:
  - Accessible at `/admin` (or via `/admin` in the bot for `ADMIN_IDS`) so regular students only see Home, Projects, and Rankings.
  - Add student projects with **Student Name(s)**, **Title**, **Category**, **Description**, and **Photo Upload** — unique codes (`001`, `002`, ...) are assigned automatically.

---

## Quick Start with Neon

1. **Create a free Neon database** at [console.neon.tech](https://console.neon.tech) and copy your connection string (`postgresql://...@ep-...neon.tech/neondb?sslmode=require`).
2. **Set `.env`** (see `.env.example`):
   - `DATABASE_URL=<your-neon-connection-string>`
   - `BOT_TOKEN=<your-botfather-token>`
   - `MINI_APP_URL=<your-https-url>`
   - `ADMIN_IDS=<your-telegram-numeric-id>`
   - `ADMIN_PASSCODE=<your-backup-passcode>`
3. **Build & Run**:
   ```bash
   npm run build
   npm start
   ```
   You will see `🐘 Connected to Neon Serverless Postgres.` and all tables will be created automatically!
4. **Run Tests**:
   ```bash
   npm test
   ```
