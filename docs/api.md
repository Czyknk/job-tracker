# API

[Back to the README](../README.md)

All endpoints live under `/api` and require `Authorization: Bearer <token>`, except the ones under `/api/auth`.
Full request and response details are in Swagger UI at http://localhost:8080/swagger-ui/index.html when the
backend runs for development (see [Development](development.md)); the everyday app does not serve it. Errors use the
RFC 9457 `ProblemDetail` format.

![Swagger UI](swagger-ui.png)

## Endpoints

| Resource | Endpoints |
| --- | --- |
| Authentication | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` |
| Account | `GET /auth/me`, `POST /auth/change-password` |
| Companies | `POST/GET /companies`, `GET /companies/lookup?q=…&limit=…` (autocomplete), `GET/PUT/DELETE /companies/{id}` |
| Dashboard | `GET /dashboard`, `GET /settings` (thresholds for the UI cues) |
| Applications | `POST/GET /applications` (POST takes `companyId` or `companyName`, creating the company if needed), `GET /applications/duplicates?offerUrl=…&companyId=…&position=…` (hint for quick add), `GET/PUT/DELETE /applications/{id}`, `POST /applications/{id}/status`, `POST /applications/{id}/apply`, `GET /applications/{id}/history`, `PUT /applications/{id}/notes`, `PUT /applications/{id}/next-step`, `POST /applications/{id}/archive`, `POST /applications/{id}/unarchive` |
| Contacts | `POST/GET /contacts`, `GET/PUT/DELETE /contacts/{id}`, `PUT/DELETE /applications/{id}/history/{entryId}/contacts/{contactId}` |
| Status history corrections | `PUT/DELETE /applications/{id}/history/{entryId}` |
| Documents | `POST/GET /documents`, `POST /documents/upload`, `GET/PUT/DELETE /documents/{id}`, `GET /documents/{id}/file`, `GET /documents/{id}/applications` (where it was used) |
| Application documents | `GET /applications/{id}/documents`, `PUT/DELETE /applications/{id}/documents/{documentId}` |
| AI summaries | `POST/GET /applications/{id}/summaries`, `GET /applications/{id}/summaries/latest`, `PUT/DELETE /applications/{id}/summaries/{summaryId}`, `PUT/DELETE /applications/{id}/summaries/{summaryId}/pin` |

## Application list filters

`GET /applications` combines its filters with AND: free-text `q`, `companyId`, `status` (repeatable), `active`,
`archived`, `staleDays`, `deadlineWithinDays` and more, and it can be sorted by `lastStatusChangedAt`. `active=true`
means not archived and the process still open; `GHOSTED` counts as finished there, although a late reply can still
move it on in the history.

## Trying it in Swagger UI

Call `POST /api/auth/login`, click **Authorize** and paste the returned `accessToken` (without the `Bearer ` prefix).
In the frontend, Settings → Developer shows the current access token for the same purpose.

Example file upload:

```bash
curl -X POST http://localhost:8081/api/documents/upload \
  -H "Authorization: Bearer <accessToken>" \
  -F "file=@CV.pdf" -F "type=CV" -F "name=CV Java Backend"
```
