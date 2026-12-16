import test from "node:test";
import assert from "node:assert/strict";
import { validateRobloxCommand } from "../roblox-commands.mjs";

test("accepts supported, normalized audio and DJ commands", () => {
  assert.deepEqual(validateRobloxCommand({ type: "audio.play", payload: { key: "scan_detect", volume: 0.4 } }), { ok: true, value: { type: "audio.play", payload: { key: "scan_detect", volume: 0.4 } } });
  assert.equal(validateRobloxCommand({ type: "dj.play", payload: { animationId: "123456" } }).ok, true);
  assert.equal(validateRobloxCommand({ type: "dj.stop" }).ok, true);
});

test("rejects unknown command types and unsafe payloads", () => {
  assert.equal(validateRobloxCommand({ type: "server.shutdown" }).ok, false);
  assert.equal(validateRobloxCommand({ type: "audio.play", payload: { key: "../secret" } }).ok, false);
  assert.equal(validateRobloxCommand({ type: "audio.groupVolume", payload: { group: "all", volume: 2 } }).ok, false);
  assert.equal(validateRobloxCommand({ type: "dj.play", payload: { animationId: "0" } }).ok, false);
  assert.equal(validateRobloxCommand({ type: "character.visibility", payload: { target: "all", visible: "yes" } }).ok, false);
  assert.equal(validateRobloxCommand({ type: "effect.trigger", payload: { effect: "arbitrary-script" } }).ok, false);
});

test("clamps optional audio playback volume and validates profile names", () => {
  assert.deepEqual(validateRobloxCommand({ type: "audio.play", payload: { key: "ui_ping", volume: 5 } }).value.payload, { key: "ui_ping", volume: 1 });
  assert.equal(validateRobloxCommand({ type: "profile.apply", payload: { profile: "showcase_01" } }).ok, true);
  assert.equal(validateRobloxCommand({ type: "profile.apply", payload: { profile: "../../admin" } }).ok, false);
});