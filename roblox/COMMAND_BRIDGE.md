# RXDZ Roblox command bridge

This phase connects the existing Railway command queue to the active Roblox scripts in the supplied map.

## Files in the map
Replace the active scripts in `ServerScriptService` with the versions in the updated map:
- `RXDZ_RailwayBridge`: polls the existing viewer/demo APIs and the new command queue.
- `RXDZ_LiveServer`: owns `ServerStorage/RXDZ_ExecuteCommand` and runs commands against the live dancer registry.

Only the active ServerScriptService scripts are changed. Backup copies in ServerStorage are intentionally left untouched.

## Command flow
1. The dashboard authenticates and posts to `POST /api/admin/roblox/commands`.
2. Railway validates the command and puts it in Redis.
3. Roblox polls `GET /api/roblox/commands?limit=5` with `X-API-Key`.
4. The Railway endpoint grants a 30-second Redis claim lease so two game servers do not receive the same pending command simultaneously.
5. The Bridge invokes the server-only `RXDZ_ExecuteCommand` BindableFunction.
6. Roblox posts the result to `POST /api/roblox/commands/ack`. The lease is released and the result is retained in the admin command history.

The existing viewer, Demo, spotlight, and DJ polling URLs remain unchanged.

## Implemented in the map
- `audio.play`: plays an existing key from `ReplicatedStorage/RXDZ_Audio.BANK`.
- `audio.groupVolume`: changes the existing SFX, UI, or ambience SoundGroup volume.
- `dj.play` / `dj.stop`: controls the current R15 DJ animation. A direct command remains active until the dashboard changes its existing DJ control command.
- `character.visibility`: hides/restores current live-line characters, by Roblox username or all.
- `effect.trigger`: short-lived scan highlight, spotlight, or confetti effect on a selected live-line character or all.
- `door.set`: opens or closes the existing `RXDZ_DoorOpen` attribute-driven door.
- `lights.set`: toggles existing facility PointLights, SpotLights, SurfaceLights and named glow parts, restoring their original state.
- `admission.config`: pauses/resumes the admission director and changes the number admitted per door batch (1–4).
- `scanner.test`: runs the existing scanner on a selected live-line character, all live-line characters, or the gun view alone with no character.
- `character.rating`: overrides the selected live character's rating for its next scan/result.

## Live character selector
- The active LiveServer exposes `RXDZ_GetLiveCharacters` as a server-only BindableFunction.
- The Bridge posts the live roster to Railway every poll cycle; the dashboard reads it from an authenticated admin endpoint.
- The roster is short-lived (25 seconds). If Roblox stops heartbeating, the dashboard marks the list offline and clears stale characters.

## Not yet implemented
- `profile.apply` is deliberately acknowledged as failed with `profiles_not_configured_in_this_map_yet`. The map does not currently contain a persistent profile catalogue or save/load contract; this must be designed before enabling it in the dashboard.
- Effects, visibility, scanner targeting, and manual ratings target the live-line characters managed by `RXDZ_LiveServer`, not actual Roblox players in the server.
- The no-character scanner test animates the scanner view on each connected client; it does not fabricate a viewer or run the character kill sequence.

## Security and setup
- Reuses the existing Roblox experience secret `RXDZ_API_KEY`; no new Railway variable is required.
- The key remains server-only and is never placed in ReplicatedStorage or browser code.
- Enable HTTP Requests for the experience.
- Keep the existing Secret Store entry restricted to the Railway host.
- A successful HTTP 202 from the admin API means queued only. The admin command result is authoritative for completed/failed execution.
