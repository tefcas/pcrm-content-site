import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// scripts/newsletter-apps-script.gs 를 구글 서비스 가짜 객체 위에서 실행합니다 (실제 시트 검증은 README 절차로 별도).
function loadAppsScript({ secret = "test-secret", lockOk = true, existingEmptyTab = false } = {}) {
  const rows = [];
  const lock = { acquired: 0, released: 0 };
  const sheet = {
    appendRow: (r) => rows.push(Array.from(r)), // vm 컨텍스트 배열을 현재 realm 배열로 복사
    getLastRow: () => rows.length,
    getRange: (row, col, numRows) => ({
      getValues: () => rows.slice(row - 1, row - 1 + numRows).map((r) => [String(r[col - 1]).replace(/^'/, "")]),
    }),
  };
  let created = existingEmptyTab;
  const ctx = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k === "NEWSLETTER_SECRET" ? secret : null) }) },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => { if (lockOk) lock.acquired += 1; return lockOk; },
        releaseLock: () => { lock.released += 1; },
      }),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: () => (created ? sheet : null),
        insertSheet: () => { created = true; return sheet; },
      }),
    },
    ContentService: {
      MimeType: { JSON: "application/json" },
      createTextOutput: (text) => ({ text, setMimeType() { return this; } }),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL("../scripts/newsletter-apps-script.gs", import.meta.url), "utf8"), ctx);
  const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: typeof body === "string" ? body : JSON.stringify(body) } }).text);
  return { post, rows, lock };
}

const payload = (over = {}) => ({
  secret: "test-secret",
  key: "k",
  email: "test+nl1@example.com",
  source: "home",
  consentVersion: "v-test",
  consentedAt: "2026-11-30T08:00:00.000Z",
  ...over,
});

test("Apps Script: 첫 구독은 헤더+행 추가, 같은 이메일(대소문자 무시)은 duplicate", () => {
  const { post, rows, lock } = loadAppsScript();
  assert.deepEqual(post(payload()), { ok: true, duplicate: false });
  assert.deepEqual(post(payload({ email: "TEST+NL1@example.com" })), { ok: true, duplicate: true });
  assert.deepEqual(post(payload({ email: "other@example.com" })), { ok: true, duplicate: false });
  assert.equal(rows.length, 3); // 헤더 1 + 데이터 2
  assert.deepEqual(rows[0], ["consented_at", "email", "source", "consent_version", "received_at"]);
  assert.deepEqual(rows[1].slice(0, 4), ["2026-11-30T08:00:00.000Z", "test+nl1@example.com", "home", "v-test"]);
  assert.equal(lock.acquired, lock.released);
});

test("Apps Script: 시크릿 불일치·미설정은 unauthorized, 행을 추가하지 않는다", () => {
  const a = loadAppsScript();
  assert.deepEqual(a.post(payload({ secret: "wrong" })), { ok: false, error: "unauthorized" });
  assert.equal(a.rows.length, 0);
  const b = loadAppsScript({ secret: null });
  assert.deepEqual(b.post(payload()), { ok: false, error: "unauthorized" });
});

test("Apps Script: JSON 아님·이메일 없음은 bad_request", () => {
  const { post, rows } = loadAppsScript();
  assert.deepEqual(post("not-json"), { ok: false, error: "bad_request" });
  assert.deepEqual(post(payload({ email: "" })), { ok: false, error: "bad_request" });
  assert.equal(rows.length, 0);
});

test("Apps Script: 잠금을 못 얻으면 busy", () => {
  const { post, rows } = loadAppsScript({ lockOk: false });
  assert.deepEqual(post(payload()), { ok: false, error: "busy" });
  assert.equal(rows.length, 0);
});

test("Apps Script: = + - @ 로 시작하는 값은 ' 를 붙여 저장한다 (수식 주입 방지)", () => {
  const { post, rows } = loadAppsScript();
  post(payload({ email: "=cmd@example.com", source: "+x" }));
  assert.equal(rows[1][1], "'=cmd@example.com");
  assert.equal(rows[1][2], "'+x");
});

test("이미 만든 빈 subscribers 탭: 헤더를 넣고 같은 이메일은 중복 처리", () => {
  const { post, rows } = loadAppsScript({ existingEmptyTab: true });
  assert.deepEqual(post(payload({ email: "test+nl1@example.com" })), { ok: true, duplicate: false });
  assert.deepEqual(post(payload({ email: "test+nl1@example.com" })), { ok: true, duplicate: true });
  assert.equal(rows.length, 2); // 헤더 1 + 데이터 1
  assert.deepEqual(rows[0], ["consented_at", "email", "source", "consent_version", "received_at"]);
});
