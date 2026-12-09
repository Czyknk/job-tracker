# Development

[Back to the README](../README.md)

## Backend

Requires Java 25 and Docker with the Compose plugin (for the database, the storage and the tests), and the Buildx
plugin to build the images of the full stack below. On Linux, set Docker up as in
[Using it every day](self-hosting.md#what-you-need): Testcontainers needs Docker without sudo (the `docker` group).

```bash
# PostgreSQL (5432) and S3-compatible storage (9000, console 9001), open to this computer only
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db minio
cd backend
./mvnw spring-boot:run            # http://localhost:8080; on Windows .\mvnw.cmd
./mvnw verify                     # full build and tests (what CI runs); Docker must be running
./mvnw test -Dtest=RefreshTokenServiceTest
```

The backend reads the repository's `.env` too when it runs from a terminal or an IDE (`cp .env.example .env`, then
set at least `JWT_SECRET`, `APP_ADMIN_EMAIL` and `APP_ADMIN_PASSWORD`), so it needs no environment variables of its
own; any you do set win over the file. Spring reads it as a plain properties file: no quotes around values and no
comments after them. The refresh cookie is `Secure` by default; Compose turns that off with `COOKIE_SECURE`, and
outside Compose the setting is `APP_SECURITY_REFRESH_COOKIE_SECURE`. Tests ignore the AI settings from `.env`.

The development setup is its own Compose project (`job-tracker`, from `docker-compose.dev.yml`) with its own
database and storage, so test data never mixes with the everyday app (`job-tracker-app`, plain
`docker compose up -d` or `./job-tracker start`, on port 8081; see [Using it every day](self-hosting.md)). The full
stack can also run in Docker for development, built from this source
(`docker compose -f docker-compose.yml -f docker-compose.build.yml -f docker-compose.dev.yml up -d --build`): its app
is on http://localhost:8082.

Flyway migrations run automatically on startup. A schema change is always a new `V<n>__*.sql`; committed migrations
are never edited.

### Null-safety

Every package has a `package-info.java` with `@NullMarked` (JSpecify), so a type means "never null" unless it is
`@Nullable`. A new package gets the same `package-info.java`; a new optional value (a column without `NOT NULL`, a
request field without `@NotNull`, a `@RequestParam(required = false)`) gets `@Nullable`.

- **NullAway** checks this in every Maven build (the `nullaway` profile in `pom.xml`, so CI, Docker and `mvnw`) and
  fails the build with `[NullAway]` and the place where null can get through. IntelliJ's own build leaves it out
  and shows its nullability inspections instead.
- **Tests** share the packages but compile without NullAway, because they pass null on purpose (a missing admin
  e-mail, an absent body).
- **Spring Data** checks the annotations at runtime: a repository method or projection getter in a null-marked
  package that returns null without `@Nullable` throws `Return value is null but must not be null`.

## Frontend

Requires [Node](https://nodejs.org/en/download) 26 (the version CI uses).

```bash
cd frontend
npm ci
npm run dev                       # http://localhost:5173, proxies /api to localhost:8080
npm run dev:demo                  # the GitHub Pages demo, API mocked in the browser, no backend needed
npm run lint                      # oxlint
npm test                          # Vitest in jsdom; npm run test:watch reruns on every change
npm run check:contrast            # WCAG contrast of the colour tokens in both themes
npm run build                     # type check and production build
npm run screenshots               # redo docs/screenshots from the demo, in a headless Chrome, Edge or Chromium
npm run api:generate              # regenerate src/shared/api/schema.d.ts from a running backend
```

More in [frontend/README.md](../frontend/README.md).

## Tests

- `*ServiceTest` are mostly Mockito unit tests of the business rules.
- `*ApiTest` are `@SpringBootTest` integration tests through MockMvc against a throwaway PostgreSQL container
  (Testcontainers), never against the development database, with their own configuration (no secrets needed).
- No AI key or server is configured in tests, so no AI is ever called: summary generation is covered by the
  access-control and "AI unavailable" tests, and the version endpoints (edit, pin, delete) by tests on stored
  summaries.
- The frontend tests use Vitest in jsdom with Testing Library, next to the code they test (`*.test.ts(x)`). They
  run in the `Europe/Warsaw` time zone whatever the machine uses, because the app shows dates in local time.
  Browser APIs that jsdom lacks and the app calls (`<dialog>`, `matchMedia`, `ResizeObserver` and a few more) get
  small stand-ins in `frontend/src/test/polyfills.ts`.

## CI/CD

GitHub Actions runs on every push to `main` and every pull request:

- **Build and test**: `./mvnw verify` for the backend, NullAway included.
- **Frontend lint and build**: lint, tests, contrast check, the production build and the demo build.
- **Docker image**: builds the backend image and publishes it to GitHub Container Registry on `main`.

A separate workflow publishes the demo to GitHub Pages when the frontend changes on `main`. Dependabot proposes
weekly updates of Maven and npm dependencies, GitHub Actions and Docker images.
