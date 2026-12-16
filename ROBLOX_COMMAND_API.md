# RXDZ Roblox Command API (Phase 1)

The command queue is additive. Existing Roblox polling contracts are preserved.

## Authentication
- Dashboard routes use the existing admin session cookie / bearer session.
- Roblox routes use X-API-Key and the existing Railway RXDZ_API_KEY value.
- Never expose this key in browser code or ReplicatedStorage.

## Dashboard
POST /api/admin/roblox/commands accepts JSON such as:
{"type":"audio.play","payload":{"key":"scan_detect","volume":0.7}}

Supported command types:
- audio.play: { key, volume? }
- audio.groupVolume: { group: "sfx"|"ui"|"amb", volume: 0..1 }
- dj.play: { animationId: "<numeric asset id>" }
- dj.stop: {}
- character.visibility: { target: "all"|"<Roblox username>", visible: boolean }
- effect.trigger: { effect: "scan"|"spotlight"|"confetti" }
- profile.apply: { profile: "<1-32 safe characters>" }

The endpoint returns HTTP 202 and a unique command ID. Acceptance is not proof of game execution.

## Roblox server
- GET /api/roblox/commands?limit=5 returns pending commands without removing them.
- POST /api/roblox/commands/ack accepts { commandId, status: "completed"|"failed", message? }.
- Commands remain pending until acknowledged and expire after two minutes.
- The Bridge must deduplicate command IDs and acknowledge only after execution.
- Each server handler must validate target instances before changing the game.

## Railway variables
No new variable is required for Phase 1. The endpoints reuse the existing RXDZ_API_KEY.