# Configuration

[Back to the README](../README.md)

Defaults work with the provided `docker-compose.yml`; override them with environment variables or `.env` (which
Docker Compose reads, and the backend too when it runs outside Docker, for development).

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_TIMEZONE` | `Europe/Warsaw` | Time zone for dates and "today" (ISO 8601 zone id) |
| `JWT_SECRET` | none (required) | Signing key for access tokens, at least 32 bytes |
| `APP_ADMIN_EMAIL`, `APP_ADMIN_PASSWORD` | none | Owner account created when the user table is empty (password at least 12 characters) |
| `APP_ADMIN_RESET_PASSWORD` | `false` | Account recovery: if `true`, the password of `APP_ADMIN_EMAIL` is reset to `APP_ADMIN_PASSWORD` on start; remove it again after signing in |
| `SESSION_TTL` | `30d` in Compose | How long a sign-in lasts without use (the refresh token); `7d` outside Compose (`APP_SECURITY_REFRESH_TTL`) |
| `COOKIE_SECURE` | `false` in Compose | Set to `true` behind HTTPS so the refresh cookie is sent only over TLS (outside Compose: `APP_SECURITY_REFRESH_COOKIE_SECURE`, `true` by default) |
| `APP_DEMO_ENABLED` | `false` | Read-only demo instance (see below) |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | `localhost`, `jobtracker`, `jobtracker` | PostgreSQL connection |
| `DB_NAME` | `jobtracker` | Database name in Compose, which builds `DB_URL` from it |
| `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `S3_REGION` | local storage defaults | S3-compatible storage |
| `AI_BASE_URL`, `AI_MODEL` | none | An OpenAI-compatible API and its model (see [AI summaries](#ai-summaries)); without them everything works except the AI summaries (`503`) |
| `AI_API_KEY` | none | The provider's key, if it needs one |
| `AI_FALLBACK_MODEL` | none | A second model for 429/5xx, timeouts and connection errors |
| `APP_AI_TIMEOUT` | `60s` | How long to wait for an AI answer; the fallback model gets the same time again |
| `APP_AI_DEFAULT_LANGUAGE` | `pl` | Language of AI summaries (BCP 47 tag) when the request does not choose one |
| `APP_BIND` | every address | The address port 8081 of the everyday app listens on: `127.0.0.1` for this computer only, or the computer's address in one network (see [On other devices](self-hosting.md#on-other-devices-same-network)) |
| `APP_IMAGE_TAG` | `latest` | The released version the everyday app runs, without the `v` (`0.2.0`); the `job-tracker` command sets it to the release its folder has checked out (see [Updates](self-hosting.md#updates)) |
| `BACKUP_DIR` | `Job Tracker backups` in Documents | Where the `job-tracker` command puts backups (read by the scripts, not the app) |
| `APP_DASHBOARD_STALE_DAYS`, `APP_DASHBOARD_DEADLINE_DAYS`, `APP_DASHBOARD_LIMIT` | `14`, `7`, `10` | Thresholds of the dashboard and the list cues (also served by `GET /api/settings`): days without response, days until a deadline, items per list |

## AI summaries

The AI summaries work with any API that speaks the OpenAI protocol: a hosted one, with the provider's base URL, model
and key (Gemini, for example, has a free tier and an
[OpenAI-compatible endpoint](https://ai.google.dev/gemini-api/docs/openai)), or a model on your own computer, such as
Ollama, LM Studio or llama.cpp, so the job descriptions never leave it. For a local one, set in `.env`:

```bash
# Ollama on this computer, as the app container sees it
AI_BASE_URL=http://host.docker.internal:11434/v1
AI_MODEL=<a model your server has>
# No second model
AI_FALLBACK_MODEL=
# A local model may take minutes
APP_AI_TIMEOUT=300s
```

The server must accept connections from Docker containers, not only from `localhost` (for Ollama on Linux:
`OLLAMA_HOST`); keep its port closed to other devices. Summaries are in Polish by default, so a model that writes
Polish well gives better results.

If summaries fail with "AI provider is unreachable or timed out", see
[Troubleshooting](troubleshooting.md#ai-provider-is-unreachable).

Uploaded documents may be up to 10 MB (`spring.servlet.multipart` in `application.yml`; nginx in front allows a
little more).

## Read-only demo instance

Besides the browser-only demo on GitHub Pages, the backend has a demo mode of its own: a dedicated, read-only instance
with fictional sample data and a public demo account (no owner account, no AI key).

```bash
docker compose -f docker-compose.yml -f docker-compose.demo.yml up -d    # http://localhost:8083
```

It runs the released images; to run this folder's source, add `-f docker-compose.build.yml` before the demo file and
`--build`.

Log in with `demo@job-tracker.example` / `demo-readonly-pass`. The `DEMO` role can read everything and modify nothing.
Demo mode refuses to start next to an owner account, because the application has no per-user data isolation and the
demo user would see the owner's data.
