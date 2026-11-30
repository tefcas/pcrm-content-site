import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import {
  saveLocal,
  sendToWebhook,
  saveSubscription,
  subscriberKey,
  NewsletterStoreError,
} from "../src/lib/newsletter-store.ts";

const sub = (email = "test+nl1@example.com") => ({
  email,
  source: "home",
  consentVersion: "v-test",
  consentedAt: "2026-11-30T08:00:00.000Z",
});
const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "nl-")), "subs.jsonl");
const ENV = { NEWSLETTER_WEBHOOK_URL: "https://hook.example.test/exec", NEWSLETTER_WEBHOOK_SECRET: "test-secret" };
const jsonRes = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });
const isStoreError = (status, reason) => (e) => e instanceof NewsletterStoreError && e.status === status && e.reason === reason;

test("subscriberKey 는 같은 이메일에 같은 64자 hex 를 준다", () => {
  assert.equal(subscriberKey("a@example.com"), subscriberKey("a@example.com"));
  assert.notEqual(subscriberKey("a@example.com"), subscriberKey("b@example.com"));
  assert.match(subscriberKey("a@example.com"), /^[0-9a-f]{64}$/);
});

test("saveLocal: 같은 이메일을 두 번 저장하면 한 줄만 남고 두 번째는 duplicate", () => {
  const f = tmpFile();
  assert.deepEqual(saveLocal(sub(), f), { mode: "local", duplicate: false });
  assert.deepEqual(saveLocal(sub(), f), { mode: "local", duplicate: true });
  assert.deepEqual(saveLocal(sub("other@example.com"), f), { mode: "local", duplicate: false });
  const lines = fs.readFileSync(f, "utf8").trim().split("\n");
  assert.equal(lines.length, 2);
  assert.equal(JSON.parse(lines[0]).key, subscriberKey("test+nl1@example.com"));
});

test("sendToWebhook: env 가 없으면 503 not_configured, fetch 를 호출하지 않는다", async () => {
  let called = false;
  const fetchImpl = async () => { called = true; return jsonRes({ ok: true }); };
  await assert.rejects(sendToWebhook(sub(), { env: {}, fetchImpl }), isStoreError(503, "not_configured"));
  await assert.rejects(
    sendToWebhook(sub(), { env: { NEWSLETTER_WEBHOOK_URL: ENV.NEWSLETTER_WEBHOOK_URL }, fetchImpl }),
    isStoreError(503, "not_configured"),
  );
  assert.equal(called, false);
});

test("sendToWebhook: 본문에 secret·key·동의 기록을 담아 POST 한다", async () => {
  let seen;
  const fetchImpl = async (url, init) => { seen = { url, init }; return jsonRes({ ok: true, duplicate: false }); };
  assert.deepEqual(await sendToWebhook(sub(), { env: ENV, fetchImpl }), { mode: "webhook", duplicate: false });
  assert.equal(seen.url, ENV.NEWSLETTER_WEBHOOK_URL);
  assert.equal(seen.init.method, "POST");
  assert.equal(seen.init.headers["content-type"], "application/json");
  assert.equal("authorization" in seen.init.headers, false);
  assert.deepEqual(JSON.parse(seen.init.body), {
    secret: "test-secret",
    key: subscriberKey("test+nl1@example.com"),
    ...sub(),
  });
});

test("sendToWebhook: 응답 duplicate:true 를 중복으로 해석한다", async () => {
  const fetchImpl = async () => jsonRes({ ok: true, duplicate: true });
  assert.deepEqual(await sendToWebhook(sub(), { env: ENV, fetchImpl }), { mode: "webhook", duplicate: true });
});

test("sendToWebhook: 실패 응답은 모두 502 로 분류한다", async () => {
  const cases = [
    [async () => jsonRes({ ok: false, error: "unauthorized" }), "rejected"],
    [async () => jsonRes({ duplicate: false }), "rejected"],
    [async () => new Response("<html>login</html>", { status: 200 }), "bad_response"],
    [async () => jsonRes(null), "bad_response"],
    [async () => jsonRes({ ok: true }, 500), "bad_status"],
    [async () => { throw new Error("ECONNREFUSED"); }, "network"],
  ];
  for (const [fetchImpl, reason] of cases) {
    await assert.rejects(sendToWebhook(sub(), { env: ENV, fetchImpl }), isStoreError(502, reason), reason);
  }
});

test("sendToWebhook: 실제 fetch 로 Apps Script 식 302 리다이렉트를 따라가 JSON 을 읽는다", async () => {
  // Apps Script /exec 흉내: POST 를 받으면 302 로 다른 경로를 알려 주고, 그 경로(GET)에서 결과 JSON 을 준다
  let received;
  const server = http.createServer((req, res) => {
    if (req.method === "POST" && req.url === "/exec") {
      let b = "";
      req.on("data", (c) => (b += c));
      req.on("end", () => {
        received = JSON.parse(b);
        res.writeHead(302, { location: "/echo" });
        res.end();
      });
      return;
    }
    if (req.method === "GET" && req.url === "/echo") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, duplicate: false }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  try {
    const env = { NEWSLETTER_WEBHOOK_URL: `http://127.0.0.1:${port}/exec`, NEWSLETTER_WEBHOOK_SECRET: "test-secret" };
    assert.deepEqual(await sendToWebhook(sub(), { env }), { mode: "webhook", duplicate: false });
    assert.equal(received.secret, "test-secret");
    assert.equal(received.email, "test+nl1@example.com");
  } finally {
    server.close();
  }
});

test("saveSubscription: dev + 웹훅 없음 → 로컬 파일, 그 외 → 웹훅", async () => {
  const f = tmpFile();
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return jsonRes({ ok: true, duplicate: false }); };

  assert.deepEqual(await saveSubscription(sub(), { env: { NODE_ENV: "development" }, localFile: f, fetchImpl }), {
    mode: "local",
    duplicate: false,
  });
  assert.equal(calls, 0);

  assert.deepEqual(
    await saveSubscription(sub(), { env: { NODE_ENV: "development", ...ENV }, localFile: f, fetchImpl }),
    { mode: "webhook", duplicate: false },
  );
  await assert.rejects(
    saveSubscription(sub(), { env: { NODE_ENV: "production" }, localFile: f, fetchImpl }),
    isStoreError(503, "not_configured"),
  );
  assert.equal(calls, 1);
  assert.equal(fs.readFileSync(f, "utf8").trim().split("\n").length, 1);
});
