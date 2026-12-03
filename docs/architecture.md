# Architecture

[Back to the README](../README.md)

## Overview

```mermaid
flowchart LR
    subgraph Browser
        SPA["React SPA<br/>TypeScript, Vite"]
    end
    subgraph App["Spring Boot API"]
        Controllers["Controllers<br/>REST + validation"] --> Services["Services<br/>business rules, transactions"]
        Services --> Repos["Spring Data JPA"]
        Services --> Storage["ObjectStorage<br/>S3 client"]
        Services --> LLM["LlmClient<br/>OpenAI-compatible"]
    end
    SPA -- "/api, JWT" --> Controllers
    Repos --> DB[("PostgreSQL<br/>schema by Flyway")]
    Storage --> S3[("S3-compatible storage<br/>document files")]
    LLM --> AI["AI model, hosted or local<br/>(Ollama, LM Studio, ...)"]
```

The backend is organised package-by-feature (`jobapplication`, `company`, `contact`, `document`, `summary`,
`dashboard`, `auth`, …), each with the classic layers controller → service → repository and records as DTOs.
Services throw a small set of domain exceptions; one handler maps them to RFC 9457 `ProblemDetail` responses, and
security errors use the same format.

The frontend is organised the same way (`src/features/*`), with shared building blocks in `src/shared` (API client,
layout, status colours, UI states). API types are generated from the backend's OpenAPI document. See
[frontend/README.md](../frontend/README.md).

## Data model

```mermaid
erDiagram
    COMPANY ||--o{ JOB_APPLICATION : receives
    COMPANY ||--o{ CONTACT : employs
    JOB_APPLICATION ||--o{ STATUS_HISTORY : records
    JOB_APPLICATION ||--o{ OFFER_SUMMARY : has
    JOB_APPLICATION }o--o{ DOCUMENT : uses
    STATUS_HISTORY }o--o{ CONTACT : involves
```

Postgres stores metadata (including the object key of each file); file contents live in S3 storage.

## Status history

The status history is the source of truth. `currentStatus`, `dateFound` and `dateApplied` on an application are
projections of it, kept in sync both ways:

- a status change appends an entry, optionally backdated;
- editing the dates of an application moves the matching `FOUND` and `APPLIED` entries;
- correcting or deleting an entry recomputes the projections, after the whole timeline has been validated in memory.

The rules are the same everywhere: `FOUND` always comes first and cannot be removed, the other entries are ordered by
time, a final outcome (`ACCEPTED`, `REJECTED`, `WITHDRAWN`) must be last, and an application cannot be applied to
before it was found. `lastStatusChangedAt` is not stored at all: it is derived from the history with a subquery, so it
cannot drift.

## Security

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    C->>A: POST /api/auth/login (email, password)
    A-->>C: access token (JWT, 15 min) + refresh token (httpOnly cookie)
    C->>A: GET /api/... with Authorization: Bearer
    C->>A: POST /api/auth/refresh (cookie)
    A-->>C: new access token + rotated refresh cookie
```

- Stateless API secured with Spring Security (OAuth2 resource server, HS256 JWT with a pinned algorithm).
- Passwords are hashed with BCrypt; login errors are generic and take comparable time for unknown users.
- Refresh tokens are random, stored only as SHA-256 hashes, rotated on every use, and reuse of a consumed token
  revokes the whole session. The cookie is `httpOnly`, `SameSite=Strict` and scoped to `/api/auth`.
- The frontend keeps the access token in memory only. A request that gets `401` renews the session once through the
  refresh cookie and is retried.
- Roles: `ADMIN` can do everything, `DEMO` is read-only. Authorization is decided by HTTP method in one place (reads
  for any role, writes for `ADMIN`), so no side effect may hide behind a `GET`.
- There is a single owner account, created on first start from environment variables (no registration).

## Design decisions

- **Flyway owns the schema**; `ddl-auto: validate` fails fast on any entity/migration mismatch.
- **Null-safety is checked at build time.** Every backend package is `@NullMarked` (JSpecify): nothing is null unless
  marked `@Nullable`, as for the optional columns, request fields and query parameters. NullAway, an Error Prone
  check, fails the build when null can reach a place that does not allow it, and Spring Data checks the same
  annotations on repository results at runtime. Entities get one exception: fields that Hibernate or the service
  set before the first save (`version`, the derived `lastStatusChangedAt`, `dateFound`) are marked as initialized
  outside the constructor.
- **Optimistic locking** on applications: a full update carries the version the client read, and a conflict is a
  `409` that the UI explains with a way to reload.
- **One clock**: services take an injected `Clock` and a configured time zone, so "today", deadlines and relative
  dates are testable and do not depend on the server's zone.
- **Metadata in the database, bytes in S3**, behind an `ObjectStorage` abstraction. Storage is not transactional, so
  a file is removed explicitly when saving its metadata fails. Documents attached to applications cannot be deleted,
  only archived.
- **AI is used for one narrow task.** The job posting is passed as delimited data and the model is told to ignore any
  instructions inside it; the call happens outside any database transaction, and a second model takes over on
  `429`/`5xx`, timeouts and connection errors.
- **Provider-agnostic integrations**: the AI client speaks the OpenAI protocol and storage the S3 protocol, so
  switching provider is a configuration change.
- **Frontend styling**: design tokens in CSS custom properties with `light-dark()`, so both themes live side by side;
  CSS Modules per component; one colour per pipeline phase. A script in CI checks the WCAG contrast of the token
  pairs in both themes.
- **The demo is the real frontend**: on GitHub Pages the same build answers its API calls in the browser with
  [MSW](https://mswjs.io/) handlers over a seeded store in `localStorage`, so every screen works without a server.
