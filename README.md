# ScholarShelf — College Learning Website

A clean, owner-controlled learning library where **only the instructor (owner)** can upload courses and study materials from any platform, while **students** can freely browse, take courses, track their progress, and rate courses.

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
- **Add Courses From Any Platform** — Paste any course link and ScholarShelf auto-detects the platform and inline embed support.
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
├── server.js          # Express 5 API server, security headers, static serving
├── lib/
│   ├── db.js          # SQLite schema initialization (node:sqlite)
│   ├── auth.js        # scrypt hashing, sessions, cookies, rate limiting
│   ├── media.js       # Platform detection, embed URLs, upload allowlists
│   └── seed.js        # Starter college courses (idempotent)
└── public/
    ├── index.html     # SPA shell
    ├── css/styles.css # Editorial academic Vanilla CSS design system
    ├── assets/covers/ # Curated academic course cover artwork
    └── js/            # API client, router, catalog, player, My Learning, Studio
```

## Security Notes
- Uploaded files and the SQLite database live inside `data/` (gitignored). Back up `data/` periodically in production.
- Executable and active web file types (`.html`, `.svg`, `.js`, `.php`, `.sh`, etc.) are rejected on upload to prevent stored XSS.
- Always set `SECURE_COOKIES=true` when deploying behind HTTPS.
