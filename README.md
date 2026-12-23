# Lumora — College Learning Website

A clean, owner-controlled learning library where **only the instructor (owner)** can upload courses and study materials from any platform, while **students** can freely browse, take courses, track their progress, and rate courses.

## Access the Website

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/amrohassan587-bit/College-learning-website-)

Click the button, sign in to Render, and Render builds this repo with the included `render.yaml` blueprint. You get a public HTTPS website URL. Open `<your-url>/#/admin` to claim your owner account.

- Render plan: the blueprint uses the `starter` plan because it needs a persistent disk for the database and uploaded files.
- After Render gives you your URL, add it here so it is easy to find:

  **Live website:** *paste your Render URL here*

## Key Features

### For Students (Read, Take & Rate Only)
- **Curated Course Catalog** — Search by title, course code (e.g., `CS 101`), instructor, or topic; filter by subject or platform; sort by Featured, Highest Rated, Newest, or Title.
- **Multi-Platform Course Player** — Seamlessly embeds YouTube videos/playlists, Vimeo videos, Google Drive previews, uploaded MP4/WebM videos, audio lectures, PDF documents, images, and reading notes — plus clean launcher cards for external platforms (Coursera, Udemy, edX, Khan Academy, MIT OCW, freeCodeCamp, and any URL).
- **Progress Tracking & Bookmarks** — Students can mark lessons complete, see course progress bars, and bookmark courses under **My Learning** (no student account required).
- **Ratings & Reviews** — Students can rate published courses from 1 to 5 stars, leave optional feedback, and update their own rating anytime.

### For the Owner / Instructor Only (`#/admin`)
- **Real Server-Side Authentication** — Passwords hashed with `scrypt` + per-user random salt, `HttpOnly` `SameSite=Lax` sessions stored as SHA-256 hashes in SQLite, and login rate limiting.
- **Protected Endpoints** — Every create, edit, upload, reorder, publish, and delete endpoint strictly verifies the owner session server-side (`401 Unauthorized` otherwise).
- **One-Time Owner Setup** — On first startup (if `ADMIN_EMAIL` / `ADMIN_PASSWORD` are not set), the first person to open `#/admin` creates the single owner account. That setup endpoint locks permanently (`403 Forbidden`) afterward.
- **Add Courses From Any Platform** — Paste any course link and Lumora auto-detects the platform and inline embed support.
- **File Uploads (up to 100 MB)** — Drag-and-drop PDFs, videos, audio, PowerPoint slides, Word/Excel docs, ZIP archives, images, notebooks, and text files. Stored safely under randomized filenames with an explicit extension allowlist and `X-Content-Type-Options: nosniff`.
- **Drafts, Reordering & Moderation** — Keep unfinished courses as drafts (hidden from students), reorder curriculum lessons, upload custom cover artwork or pick from curated academic covers, and moderate student reviews.

## Requirements
- **Node.js >= 22.5** (uses Node's built-in `node:sqlite` — no native addon compilation needed)

## Quick Start

```bash
npm install
npm start
```

Open the URL printed in your terminal (default `http://localhost:3000`), then click **Instructor** in the top bar (or navigate to `/#/admin`) to claim your one-time owner account.

## Configuration (Environment Variables)

Copy `.env.example` to `.env` (or configure in your hosting platform):

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP server port |
| `ADMIN_NAME` | `Course Instructor` | Optional initial owner display name |
| `ADMIN_EMAIL` | *(empty)* | Optional initial owner email (paired with `ADMIN_PASSWORD`) |
| `ADMIN_PASSWORD` | *(empty)* | Optional initial owner password (8+ chars) |
| `SECURE_COOKIES` | `false` | Set `true` in production behind HTTPS |
| `DATA_DIR` | `./data` | Directory for SQLite database and uploaded files |
| `SEED_DEMO_COURSES` | `true` | Set `false` to start with an empty course catalog |

## Project Structure

```text
├── Dockerfile         # Node 22 container with persistent /app/data volume
├── render.yaml        # One-click Render HTTPS deployment blueprint
├── server.js          # Express 5 API server, PWA headers, security headers
├── lib/
│   ├── db.js          # SQLite schema initialization (node:sqlite)
│   ├── auth.js        # scrypt hashing, sessions, cookies, rate limiting
│   ├── media.js       # Platform detection, embed URLs, upload allowlists
│   └── seed.js        # Starter college courses (idempotent)
└── public/
    ├── index.html           # PWA-ready SPA shell & mobile bottom tab bar
    ├── manifest.webmanifest # Android & iOS installable app manifest
    ├── sw.js                # Service Worker (offline shell, fresh /api)
    ├── css/styles.css       # Editorial academic Vanilla CSS design system
    ├── assets/icons/        # Crisp PNG app icons (iOS & Android maskable)
    ├── assets/covers/       # Curated academic course cover artwork
    └── js/                  # API client, router, catalog, player, My Learning, Studio
```

## Running on Android & iOS (Installable PWA)

Lumora is built as an installable **Progressive Web App (PWA)** with a native-style bottom tab bar, safe-area inset support for notched screens, touch-friendly controls, iOS auto-zoom prevention, and a service worker.

1. **Deploy once over HTTPS** (phones require HTTPS to install PWAs and access your site from anywhere):
   - **Render (easiest):** Connect this GitHub repo in Render and deploy using the included `render.yaml` (includes a persistent disk so courses & uploaded files survive restarts, plus automatic HTTPS and `SECURE_COOKIES=true`).
   - **Docker (any VPS, Railway, Fly.io):**
     ```bash
     docker build -t lumora .
     docker run -d -p 3000:3000 -v lumora-data:/app/data --name lumora lumora
     ```
2. **Claim your owner account** at `https://<your-domain>/#/admin`.
3. **Install on phones & tablets:**
   - **Android (Chrome/Edge):** Open your live URL and tap **Install** on the banner (or menu `⋮` → **Add to Home screen / Install app**).
   - **iOS (Safari):** Open your live URL, tap the **Share** button, then tap **Add to Home Screen**.

### Quick Same-Wi-Fi Testing
Because the server binds to `0.0.0.0`, while `npm start` is running on your computer, phones on the same Wi-Fi network can open `http://<your-computer-ip>:3000` to test the mobile layout immediately (full PWA install requires HTTPS).

## Security Notes
- Uploaded files and the SQLite database live inside `data/` (gitignored). Back up `data/` periodically in production.
- Executable and active web file types (`.html`, `.svg`, `.js`, `.php`, `.sh`, etc.) are rejected on upload to prevent stored XSS.
- Always set `SECURE_COOKIES=true` when deploying behind HTTPS.
