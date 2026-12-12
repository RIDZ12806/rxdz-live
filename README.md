# RXDZ LIVE Worker

Reads TikTok LIVE comments and queues Roblox usernames in Upstash Redis.

## Comment format
`/RX RobloxUsername`

Example: `/RX Builderman`

Only 3–20 English letters, digits, and underscores are accepted. TikTok handle and Roblox username are stored separately.

## Railway Variables
- `TIKTOK_USERNAME` — TikTok LIVE handle, without `@`.
- `UPSTASH_REDIS_REST_URL` — Upstash Redis REST URL.
- `UPSTASH_REDIS_REST_TOKEN` — Upstash Redis REST token.
- `RXDZ_API_KEY` — secret matching the Roblox poller's `X-API-Key` header.
- `PORT` — normally supplied by Railway automatically.

Never put secret values in GitHub.

## Roblox endpoint
`GET /api/roblox/pull?max=3` with header `X-API-Key: your-secret`

Response:
```json
{"viewers":[{"tiktok":"viewer_handle","roblox":"RobloxUsername","receivedAt":"..."}]}
```

This matches the existing Roblox poller response shape.

## Notes
The TikTok connector is an unofficial community library; TikTok protocol changes or restrictions may interrupt connectivity. This worker does not edit Roblox scripts or maps.

## TikTok profile pictures on the Roblox cards

When a viewer's `/rx` command is queued, `avatar.mjs` downloads their TikTok profile picture,
resizes it with `sharp` to `AVATAR_SIZE` (default 64) and adds it to the queued entry as
`avatar: { size, format: "rgb", data: <base64 of size*size*3 bytes> }`. `/api/roblox/pull` returns it
with each viewer; the dashboard queue view only gets `hasAvatar: true`.

Optional environment variables: `AVATAR_ENABLED=0` turns it off, `AVATAR_SIZE` (16-128).
If the download or `sharp` fails the viewer is still queued, just without a picture.
