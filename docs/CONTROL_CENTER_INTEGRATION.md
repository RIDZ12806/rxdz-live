# RXDZ LIVE Control Center Integration

This document describes the existing admin API contract and the safe integration path for the separate RXDZ LIVE Control Center.

## Current worker capabilities (existing; do not duplicate)

All admin endpoints require the frontend-origin check and an authenticated admin session:
- `POST /api/admin/login` — creates a 12-hour signed admin session.
- `GET /api/admin/me` — reports whether the supplied session is authenticated.
- `POST /api/admin/logout` — clears the admin cookie.
- `GET /api/admin/status` — TikTok runtime, queue count, demo status, and DJ status.
- `GET /api/admin/events?limit=50` — recent TikTok events.
- `GET /api/admin/queue?limit=50` — queued viewers (without raw avatar pixels).
- `DELETE /api/admin/queue` — clears the queue.
- `GET /api/admin/dj`, `PUT /api/admin/dj` — DJ library.
- `PUT /api/admin/dj/control`, `PUT /api/admin/dj/volume` — DJ controls.
- `POST /api/admin/tiktok/reconnect`, `POST /api/admin/tiktok/disconnect` — TikTok connection.
- `GET /api/admin/config`, `PUT /api/admin/config` — demo names and settings.
- `PUT /api/admin/demo/spotlight` — spotlight and rating configuration.

Roblox polling contracts must remain unchanged:
- `GET /api/roblox/pull?max=3` with `X-API-Key`
- `GET /api/roblox/control` with `X-API-Key`
- `GET /api/roblox/spotlight` with `X-API-Key`
- `GET /api/roblox/dj-control` with `X-API-Key`

## Frontend authentication

The login endpoint returns a short-lived signed token in its JSON response and also sets an HttpOnly Secure cookie. Browser clients should:
1. Use `credentials: "include"` on requests.
2. Keep the token in memory only if using the `Authorization: Bearer` fallback.
3. Never persist admin passwords or tokens in localStorage.
4. Send requests only over HTTPS.
5. Handle `401 login_required` by returning to the login screen.

The separate control-center origin must be explicitly added to `RXDZ_FRONTEND_ORIGIN` on Railway. The worker accepts a comma-separated origin list. Preserve the existing `https://ridz12806.github.io` value when adding the new origin. Do not use wildcard CORS.

## Important CORS observation

The current worker validates the request Origin using `RXDZ_FRONTEND_ORIGIN` (plus the existing legacy GitHub Pages origin). The repository does not yet include a separate control-center frontend, so its final production origin is not known at this stage. Set the exact origin only after the control-center hosting URL is selected.

For cookie-based cross-origin requests, browser preflight/CORS handling must also permit credentials and the required headers. Verify this in a browser before deploying any UI. Do not weaken origin validation.

## Not implemented yet

There is no general Roblox command queue or generic sound/effect/character control API in the current worker. Do not make the dashboard present these controls as live until both sides are implemented:
- Worker admin command endpoint and validated command schema.
- Roblox polling/acknowledgement bridge using the existing Roblox API key, or a separately scoped bridge credential.
- Idempotent command IDs, expiry, allow-listed command types, bounded payload sizes, audit events, and rate limits.
- Roblox-side handler that maps allow-listed commands to existing systems without executing arbitrary code or arbitrary asset IDs.

## Safe implementation order

1. Connect the control center to existing admin APIs and confirm login/status/queue/DJ reads.
2. Add the control center's exact deployed origin to Railway configuration without removing existing origins.
3. Design and test the command bridge separately; keep existing Roblox polling response contracts backward-compatible.
4. Add Sound/Character/Effects commands only after the Roblox-side implementation is reviewed against the supplied `.rbxlx` map.
5. Deploy through Railway only after tests pass and the branch changes are reviewed.

## Secret handling

Never commit `RXDZ_API_KEY`, `RXDZ_ADMIN_PASSWORD`, `RXDZ_SESSION_SECRET`, Upstash credentials, or cookie/session values. Configure them only as Railway variables. Never embed a Roblox API key in browser JavaScript.
