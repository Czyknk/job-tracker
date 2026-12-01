# Job Tracker

[![CI](https://github.com/Czyknk/job-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/Czyknk/job-tracker/actions/workflows/ci.yml)
[![Demo](https://github.com/Czyknk/job-tracker/actions/workflows/pages.yml/badge.svg)](https://czyknk.github.io/job-tracker/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

A personal job-search tracker: every application and where it stands, the next step and when it is, the CV you sent,
the people you talked to, and an AI summary of each offer, in one place. A Spring Boot 4 / Java 25 REST API with a
React 19 + TypeScript frontend.

**[Open the live demo](https://czyknk.github.io/job-tracker/)**: the real frontend with sample data, running entirely
in your browser. Sign in with the prefilled demo account; your changes stay in your browser, and "Reset demo data"
brings the sample back.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/today-dark.png">
  <img alt="The Today page: a pipeline bar coloured by phase, applications that need attention and upcoming steps" src="docs/screenshots/today-light.png">
</picture>

## Features

- **Today**: the whole pipeline at a glance, applications that need attention (a deadline soon, no response, not
  applied yet) with one-click actions, upcoming interviews and tasks, and recent activity.
- **Recruitment pipeline**: `Found → Applied → HR screen, tech task, interviews → Offer → Accepted / Rejected`, one
  colour per phase everywhere, a planned next step on each application, and a status history you can correct.
- **Applications list**: search, filters, cues such as "deadline in 3 days" or "no response for 17 days", archive,
  and quick add with a duplicate check.
- **Documents**: upload CVs and cover letters, attach them to applications, and see which version went where and
  when it was last sent.
- **Contacts**: recruiters and interviewers linked to the exact stages they took part in.
- **AI offer summary** of a pasted job description in any language, with versions and a pinned one; a second model
  takes over when the first is unavailable.
- **Light and dark theme**, a layout built for the phone as well as the desktop, keyboard focus everywhere, and WCAG
  AA contrast checked in CI.
- **Secure sessions**: short-lived JWT access tokens, rotating refresh tokens with reuse detection, and a read-only
  demo role.

| Applications | Application details |
| --- | --- |
| ![The applications list with phase-coloured rows, cues and status chips](docs/screenshots/applications.png) | ![Application details in the dark theme: stage stepper, planned step and facts](docs/screenshots/application-details.png) |

| On a phone | |
| --- | --- |
| <img alt="Today on a phone" src="docs/screenshots/phone-today.png" width="300"> | <img alt="Application details on a phone, dark theme" src="docs/screenshots/phone-details.png" width="300"> |

## Tech stack

- **Backend**: Java 25, Spring Boot 4.2 (Web MVC, Data JPA, Validation, Security, OAuth2 resource server),
  PostgreSQL 17 with Flyway, S3-compatible storage, springdoc-openapi, Gemini through an OpenAI-compatible client.
- **Frontend**: React 19, TypeScript, Vite, React Router, CSS Modules with design tokens, types generated from the
  OpenAPI document, [MSW](https://mswjs.io/) for the in-browser demo, IBM Plex Sans.
- **Quality and delivery**: JUnit 5, Mockito, Testcontainers, null-safety with JSpecify and NullAway, oxlint, Docker
  Compose, GitHub Actions (tests, frontend build, Docker image to GHCR, demo to GitHub Pages), Dependabot.

## Architecture

```mermaid
flowchart LR
    SPA["React SPA<br/>(browser)"] -- "REST /api, JWT" --> API["Spring Boot API<br/>controllers → services → repositories"]
    API --> DB[("PostgreSQL<br/>schema by Flyway")]
    API --> S3[("S3-compatible storage<br/>document files")]
    API --> LLM["Gemini<br/>OpenAI-compatible API"]
    Demo["GitHub Pages demo<br/>same SPA, API mocked in the browser"] -.-> SPA
```

Some decisions worth a look (details in [docs/architecture.md](docs/architecture.md)):

- **The status history is the source of truth.** The current status and the found/applied dates are projections of
  it, kept in sync both ways, and corrections are validated on the whole timeline before anything is saved.
- **Optimistic locking** turns a concurrent edit into a clear "someone changed this" message instead of a silent
  overwrite.
- **Refresh tokens** are stored only as hashes, rotated on every use, and reusing an old one revokes the session.
- **Integrations sit behind interfaces** (`ObjectStorage`, `LlmClient`), file cleanup is explicit because storage is
  not transactional, and the slow AI call holds no database connection.
- **The demo runs the real frontend** with an in-browser API over seeded data, so every screen works without a
  server.

## Run locally

Requires Docker with Compose, and Node 24 for the frontend.

```bash
cp .env.example .env
```

Edit `.env` and set at least `JWT_SECRET` (32+ random bytes, e.g. `openssl rand -base64 48`), `APP_ADMIN_EMAIL`
and `APP_ADMIN_PASSWORD` (12+ characters). `GEMINI_API_KEY` is optional: a free key from
[Google AI Studio](https://aistudio.google.com/) enables the AI summaries.

```bash
docker compose up -d --build      # the app on http://localhost:8081, Swagger UI at /swagger-ui/index.html
```

Sign in with the admin account from `.env`. Other devices in your network (a phone on the same Wi-Fi) open
`http://<this computer's address>:8081`. Stop with `docker compose down`; the data stays in Docker volumes until you
add `-v`. For development (backend from the IDE, frontend with hot reload) see [Development](docs/development.md).

**Using it every day on Windows or Linux** (a shortcut, your other devices on the same Wi-Fi, daily backups, updates with one
command): see [Using Job Tracker every day](docs/self-hosting.md).

## Documentation

- [Architecture](docs/architecture.md): overview, data model, status history rules, security, design decisions
- [API](docs/api.md): endpoints, list filters, Swagger UI
- [Configuration](docs/configuration.md): environment variables and the read-only demo instance
- [Using it every day](docs/self-hosting.md): install on Windows or Linux, the `job-tracker` command, phone, backups,
  updates
- [Development](docs/development.md): running the parts separately, tests, CI/CD
- [Frontend](frontend/README.md): structure, styling, the in-browser demo

## Roadmap

Statistics (funnel, time between stages, which CV works best) · reminders · a board view by phase · Polish and English
interface · importing job-alert e-mails as suggested offers · per-user data isolation · a hosted backend

## License

GPL v3, see [LICENSE](LICENSE).
