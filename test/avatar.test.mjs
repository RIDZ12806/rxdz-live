import test from "node:test";
import assert from "node:assert/strict";
import { isSafeAvatarUrl, fetchAvatarPixels, createAvatarService } from "../avatar.mjs";

const fakeResponse = (bytes, ok = true) => ({
  ok,
  headers: { get: () => String(bytes.length) },
  arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
});
const fakeResize = async (_buf, size) => Buffer.alloc(size * size * 3, 7);

test("isSafeAvatarUrl allows only public https", () => {
  assert.equal(isSafeAvatarUrl("https://p16-sign.tiktokcdn.com/a.jpeg"), true);
  assert.equal(isSafeAvatarUrl("http://p16-sign.tiktokcdn.com/a.jpeg"), false);
  assert.equal(isSafeAvatarUrl("https://localhost/a.png"), false);
  assert.equal(isSafeAvatarUrl("https://127.0.0.1/a.png"), false);
  assert.equal(isSafeAvatarUrl("https://192.168.1.5/a.png"), false);
  assert.equal(isSafeAvatarUrl("https://172.20.0.1/a.png"), false);
  assert.equal(isSafeAvatarUrl("https://169.254.169.254/x"), false);
  assert.equal(isSafeAvatarUrl("not a url"), false);
});

test("fetchAvatarPixels returns base64 RGB of the right length", async () => {
  const out = await fetchAvatarPixels("https://cdn.example.com/a.jpg", {
    size: 8,
    fetchImpl: async () => fakeResponse(Buffer.from([1, 2, 3])),
    resize: fakeResize,
  });
  assert.equal(out.size, 8);
  assert.equal(out.format, "rgb");
  assert.equal(Buffer.from(out.data, "base64").length, 8 * 8 * 3);
});

test("fetchAvatarPixels returns null on http error, bad size or throw", async () => {
  const base = { size: 8, resize: fakeResize };
  assert.equal(
    await fetchAvatarPixels("https://cdn.example.com/a.jpg", {
      ...base,
      fetchImpl: async () => fakeResponse(Buffer.from([1]), false),
    }),
    null
  );
  assert.equal(
    await fetchAvatarPixels("https://cdn.example.com/a.jpg", {
      ...base,
      fetchImpl: async () => fakeResponse(Buffer.from([1])),
      resize: async () => Buffer.alloc(5),
    }),
    null
  );
  assert.equal(
    await fetchAvatarPixels("https://cdn.example.com/a.jpg", {
      ...base,
      fetchImpl: async () => {
        throw new Error("boom");
      },
    }),
    null
  );
});

test("avatar service caches per viewer and can be disabled", async () => {
  let calls = 0;
  const svc = createAvatarService({
    size: 8,
    resize: fakeResize,
    fetchImpl: async () => {
      calls += 1;
      return fakeResponse(Buffer.from([1]));
    },
  });
  await svc.get("https://cdn.example.com/a.jpg", "Viewer");
  await svc.get("https://cdn.example.com/a.jpg", "viewer");
  assert.equal(calls, 1);

  const off = createAvatarService({ enabled: false });
  assert.equal(await off.get("https://cdn.example.com/a.jpg", "x"), null);
});
