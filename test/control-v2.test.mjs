import test from "node:test";
import assert from "node:assert/strict";
import { validateRobloxCommand as v } from "../roblox-commands.mjs";

test("manual mode commands", () => {
  assert.equal(v({ type: "manual.set", payload: { enabled: true, hideExisting: true } }).ok, true);
  assert.equal(v({ type: "manual.set", payload: {} }).ok, false);
  for (const n of [1, 2, 3, 4]) assert.equal(v({ type: "manual.admit", payload: { usernames: ["aaa1","bbb2","ccc3","ddd4"].slice(0, n) } }).ok, true);
  assert.equal(v({ type: "manual.admit", payload: { usernames: [] } }).ok, false);
  assert.equal(v({ type: "manual.admit", payload: { usernames: ["aaa1","bbb2","ccc3","ddd4","eee5"] } }).ok, false);
  assert.equal(v({ type: "manual.admit", payload: { usernames: ["Same", "same"] } }).ok, false);
});
test("hold and remove commands", () => {
  assert.equal(v({ type: "hold.set", payload: { enabled: true } }).ok, true);
  for (const action of ["release", "remove", "continue"]) assert.equal(v({ type: "hold.action", payload: { target: "User_1", action } }).ok, true);
  assert.equal(v({ type: "hold.action", payload: { target: "User_1", action: "explode" } }).ok, false);
  assert.equal(v({ type: "character.remove", payload: { target: "all" } }).ok, false);
});
test("torch values are clamped server-side", () => {
  assert.deepEqual(v({ type: "torch.set", payload: { enabled: true, brightness: 999, range: -1, angle: 500, width: 0, duration: 999 } }).value.payload,
    { enabled: true, brightness: 10, range: 8, angle: 120, width: 0.5, duration: 30 });
});
test("admission wait time", () => {
  assert.equal(v({ type: "admission.config", payload: { waitSeconds: 15 } }).ok, true);
  assert.equal(v({ type: "admission.config", payload: { waitSeconds: 0 } }).ok, false);
});
