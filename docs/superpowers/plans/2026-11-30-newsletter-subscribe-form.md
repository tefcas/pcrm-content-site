# 뉴스레터 구독 폼 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> `superpowers:subagent-driven-development` (recommended) or
> `superpowers:executing-plans` to implement this plan task-by-task.

**Goal:** 홈 하단에 기본 비활성 뉴스레터 구독 실습 슬롯을 추가하고, 서버가 검증한 구독을 dev에서는 `.data/` 파일에, 웹훅 설정 시 구글 시트(Apps Script)에 중복 없이 저장한다.

**Architecture:** 순수 검증 모듈(`src/lib/newsletter.ts`) → 저장·전달 모듈(`src/lib/newsletter-store.ts`) → 둘을 잇는 `POST /api/newsletter`. 화면은 서버 컴포넌트 `NewsletterSection`(enabled 게이트)이 클라이언트 `NewsletterForm`을 감싼다. 시트 쪽은 `scripts/newsletter-apps-script.gs` 완성 예시가 시크릿 검사·잠금 안 중복 검사·행 추가를 맡는다.

**Tech Stack:** Next.js 16.2.10(App Router, Turbopack) · React 19.2.4 · TypeScript · Tailwind v4 토큰 · Node v26.8.2 내장 `node --test`(타입 제거로 `.ts` 직접 import) · Google Apps Script

작성: developer · 11월 30일(월) · 상태: 계획, 구현 전
기준 설계: `docs/superpowers/specs/2026-11-30-newsletter-subscribe-form-design.md` (커밋 b7c2914, 승인됨)
대체 문서: `.hermes/plans/2026-11-30_170219-newsletter-subscribe-form.md` (범용 웹훅 전제, 이 계획이 대체)

> **작성 예외:** `superpowers:writing-plans`가 요구하는 내장 `plan` 스킬이 이 환경(Hermes v0.23.5, developer 프로필)에 없다. 사용자 승인(11월 30일(월))에 따라 `plan` 스킬 없이 writing-plans의 Superpowers 규칙(공통 제약·인터페이스·체크박스·빈칸 없는 코드·자체 점검)만 적용해 작성했다.

## Global Constraints

승인된 설계에서 그대로 옮긴 프로젝트 전체 제약이다.

- 목적: 강의 실습 슬롯. 수강생이 자기 구글 시트 웹훅 URL을 환경변수에 넣으면 배포에서도 구독이 동작하는 것을 보여 준다. 실제 TEFCAS 운영 구독은 범위 밖이다.
- 노출 위치: 홈(`src/app/page.tsx`) 리포트 섹션 다음 한 곳.
- 입력: 이메일 + 필수 수신 동의 체크박스(기본 체크 해제). 그 외 개인정보는 받지 않는다.
- 기본 상태: `site.config.ts`의 `newsletter.enabled: false`. `CtaSlot`과 같은 켜기 방식.
- 수신처 기준 예시: 구글 시트 + Apps Script 웹앱. 저장소에 완성 예시 코드를 둔다.
- 로컬 dev에서 웹훅이 없으면 `.data/` 파일로 저장한다(gitignore).
- 범위 밖(이번에 넣지 않음): 측정(GA4·GTM·dataLayer), UTM 수집, 블로그 등 다른 위치 노출, 더블 옵트인, 레이트 리밋, 새 의존성, `.env.example` 복구.
- 환경변수(서버 전용, `NEXT_PUBLIC_` 금지): `NEWSLETTER_WEBHOOK_URL`, `NEWSLETTER_WEBHOOK_SECRET`.
- 규칙: 색은 토큰 유틸리티만, 외부 폰트 금지, 의존성 추가 금지(AGENTS.md 계약).
- Apps Script 제약: 요청 헤더를 읽을 수 없고 HTTP 상태 코드를 지정할 수 없다. 그래서 시크릿은 본문에, 결과는 응답 본문의 `ok`·`duplicate`로 판정한다.
- 응답: 신규·중복 모두 `200 {status:"ok"}` (가입 여부 비노출).
- 로그에는 상태 코드와 원인 분류만 남기고 이메일 원문·시크릿은 남기지 않는다.
- 보고 단계: 구현 완료(1~4) → 연동 확인(5) → 운영 적용(범위 밖, 기본 `enabled:false`, 배포는 별도 승인).

추가 실행 규칙:
- 작업 디렉터리: `/home/tefcas/.hermes/profiles/developer/workspace/pcrm-content-site`. 모든 명령은 여기서 실행한다.
- 작업 트리의 ` D .env.example`(삭제 상태)과 `?? .hermes/`는 건드리지 않는다. 커밋할 때 `git add -A`·`git commit -a`를 쓰지 않고 파일을 하나씩 지정한다.
- 테스트 이메일은 `test+nl*@example.com`, `other@example.com`, `bot@example.com`만 쓴다.
- `package.json`에 `"type"`을 추가하지 않는다. 테스트 실행 시 나오는 `MODULE_TYPELESS_PACKAGE_JSON` 경고는 정상이다.

## 사전 검증 근거 (계획 작성 시 실제 실행)

이 계획의 코드는 저장소 복사본(`cache/scratch/nl-site`, `git archive HEAD` + `node_modules` 복사)에 적용해 실행했다. 원본 저장소는 수정하지 않았다.
- `npm test`: tests 19 · pass 19 · fail 0 (실제 fetch로 302 리다이렉트를 따라가 JSON을 읽는 테스트 포함)
- `npm run lint`: 오류 0
- `npm run build`: 성공, 라우트 목록에 `ƒ /api/newsletter`
- dev: `enabled:false`일 때 홈의 `newsletter-email` 0개, `true`일 때 1개. curl 5건 → `200 ok` / `200 ok`(중복) / `422 consent` / `200 ok`(허니팟) / `422 body`, `.data` 1줄, dev 로그에 이메일 없음
- 실패 단계(RED) 출력도 같은 복사본에서 파일을 빼고 실행해 확인했다: Task 1 `fail 1`, Task 3 `pass 14 / fail 5`. Task 2의 `tests 7 / pass 6 / fail 1`은 Apps Script 테스트가 없는 시점을 기준으로 계산한 값이다(이번 확인에서는 Apps Script 테스트 파일이 있는 상태로 실행해 `tests 12 / pass 11`이 나왔다).
- 아직 검증하지 않은 것: 실제 구글 Apps Script 웹앱 응답(Task 9), 브라우저 수동 확인(Task 6 Step 6)

## 파일 맵

| 구분 | 파일 | 만드는 Task |
| --- | --- | --- |
| N | `tests/newsletter.test.mjs` | 1 |
| N | `src/lib/newsletter.ts` | 1 |
| M | `package.json` (`scripts.test`만) | 1 |
| N | `tests/newsletter-store.test.mjs` | 2 |
| N | `src/lib/newsletter-store.ts` | 2 |
| M | `.gitignore` | 2 |
| N | `tests/newsletter-apps-script.test.mjs` | 3 |
| N | `scripts/newsletter-apps-script.gs` | 3 |
| N | `src/app/api/newsletter/route.ts` | 4 |
| M | `site.config.ts` | 5 |
| N | `src/components/NewsletterForm.tsx` | 6 |
| N | `src/components/NewsletterSection.tsx` | 6 |
| M | `src/app/page.tsx` | 6 |
| M | `README.md`, `AGENTS.md` | 7 |

## Task 간 인터페이스

| 생산 Task | 인터페이스 | 소비 Task |
| --- | --- | --- |
| 1 | `validateSubscription(input: unknown, now?: Date): ValidationResult` | 4 |
| 1 | `type ValidationResult = {ok:true; bot:false; value:Subscription} \| {ok:true; bot:true} \| {ok:false; field:"body"\|"email"\|"consent"; error:string}` | 4 |
| 1 | `interface Subscription { email:string; source:"home"; consentVersion:string; consentedAt:string /* ISO */ }` | 2, 4 |
| 1 | `NEWSLETTER_MESSAGES { body, email, consent, notConfigured, retry, server }` (문자열 상수), `CONSENT_VERSION` | 4, 6 |
| 2 | `saveSubscription(sub: Subscription, opts?: StoreOptions): Promise<SaveResult>` | 4 |
| 2 | `class NewsletterStoreError { status: 502\|503; reason: "not_configured"\|"network"\|"bad_status"\|"bad_response"\|"rejected" }` | 4 |
| 2 | 웹훅 요청 본문 JSON `{ secret, key, email, source, consentVersion, consentedAt }` (`key` = 이메일 sha256 hex) | 3 |
| 3 | 웹훅 응답 본문 JSON `{ok:true, duplicate:boolean}` 또는 `{ok:false, error:"unauthorized"\|"bad_request"\|"busy"}` | 2 |
| 2 | dev 파일 `.data/newsletter-subscribers.jsonl`: 줄마다 `{key, ...Subscription}` | 4 검증 |
| 4 | `POST /api/newsletter` 요청 `{email, consent:boolean, website}` → `200 {status:"ok"}` \| `422 {error, field}` \| `502/503/500 {error}` | 6 |
| 5 | `siteConfig.newsletter { enabled:boolean; title; description; consentText; privacyHref:string\|null; successText }` | 6 |
| 6 | `<NewsletterForm consentText privacyHref successText />`, `<NewsletterSection />`(props 없음) | 6 (page.tsx) |

---

## Task 0 — 사전 확인 (수정 없음)

- [ ] **Step 1: 상태 확인**

```bash
cd /home/tefcas/.hermes/profiles/developer/workspace/pcrm-content-site
git status --short
git log --oneline -1
node -v
```

예상 결과: `git status`가 정확히 ` D .env.example`과 `?? .hermes/` 두 줄이다. `git log`가 `b7c2914 docs: 뉴스레터 구독 폼 설계 ...` 이상이다. `node -v`가 v22.18 이상이다(현재 v26.8.2). 다른 변경이 있으면 멈추고 사용자에게 보고한다.

---

## Task 1 — 입력 검증 모듈 (TDD)

산출물: `src/lib/newsletter.ts`가 Task 간 인터페이스 표의 Task 1 항목을 제공한다.

- [ ] **Step 1: 테스트 스크립트 추가**

`package.json`의 `"scripts"`에서 `"preflight": "node scripts/preflight.mjs"` 줄을 다음 두 줄로 바꾼다. 의존성은 바꾸지 않는다.

```json
    "preflight": "node scripts/preflight.mjs",
    "test": "node --test \"tests/**/*.test.mjs\""
```

테스트를 `.mjs`로 쓰는 이유: tsconfig `include`(`**/*.ts`, `**/*.tsx`, `**/*.mts`)에 걸리지 않아야 `.ts` 확장자 import가 `next build` 타입 검사를 깨지 않는다.

- [ ] **Step 2: 실패하는 테스트 작성** — `tests/newsletter.test.mjs`

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateSubscription, CONSENT_VERSION, NEWSLETTER_MESSAGES } from "../src/lib/newsletter.ts";

const NOW = new Date("2026-11-30T08:00:00.000Z");

test("정상 입력은 이메일을 trim·소문자로 정규화하고 동의 기록을 만든다", () => {
  const r = validateSubscription({ email: "  Test+NL1@Example.COM ", consent: true }, NOW);
  assert.deepEqual(r, {
    ok: true,
    bot: false,
    value: {
      email: "test+nl1@example.com",
      source: "home",
      consentVersion: CONSENT_VERSION,
      consentedAt: "2026-11-30T08:00:00.000Z",
    },
  });
});

test("consent 가 불리언 true 가 아니면 거부한다", () => {
  for (const consent of [false, undefined, null, "true", "on", 1]) {
    const r = validateSubscription({ email: "a@example.com", consent }, NOW);
    assert.deepEqual(r, { ok: false, field: "consent", error: NEWSLETTER_MESSAGES.consent }, String(consent));
  }
});

test("이메일 형식 오류를 거부한다", () => {
  for (const email of ["", "a", "a@b", "a @b.com", "a@b.c", 123, undefined, "x".repeat(250) + "@a.com"]) {
    const r = validateSubscription({ email, consent: true }, NOW);
    assert.deepEqual(r, { ok: false, field: "email", error: NEWSLETTER_MESSAGES.email }, String(email));
  }
});

test("객체가 아닌 본문은 body 오류로 거부한다", () => {
  for (const body of [null, undefined, "a@example.com", 42, ["a@example.com"]]) {
    const r = validateSubscription(body, NOW);
    assert.deepEqual(r, { ok: false, field: "body", error: NEWSLETTER_MESSAGES.body }, String(body));
  }
});

test("허니팟(website)이 채워지면 bot 으로 표시하고 값은 돌려주지 않는다", () => {
  assert.deepEqual(validateSubscription({ email: "a@example.com", consent: true, website: "http://spam" }, NOW), {
    ok: true,
    bot: true,
  });
});

test("허니팟이 빈 문자열이면 정상 처리한다", () => {
  const r = validateSubscription({ email: "a@example.com", consent: true, website: "" }, NOW);
  assert.equal(r.ok && !r.bot, true);
});
```

- [ ] **Step 3: 실패 확인**

```bash
npm test
```

예상 결과: `ERR_MODULE_NOT_FOUND` (`src/lib/newsletter.ts`)로 실패한다. 출력 끝이 `ℹ tests 1`, `ℹ pass 0`, `ℹ fail 1`이다.

- [ ] **Step 4: 최소 구현** — `src/lib/newsletter.ts`

```ts
/**
 * 뉴스레터 구독 입력 검증 — 순수 함수, 의존성 없음.
 * Node 타입 제거 실행(node --test)과 호환되도록 enum·namespace·파라미터 프로퍼티를 쓰지 않습니다.
 */

/** 동의 문구(site.config.ts newsletter.consentText)를 바꾸면 이 값을 올립니다 */
export const CONSENT_VERSION = "2026-11-30-draft";

export const NEWSLETTER_MESSAGES = {
  body: "요청 형식이 올바르지 않습니다",
  email: "이메일 주소 형식을 확인해 주세요",
  consent: "수신 동의가 필요합니다",
  notConfigured: "구독 연동이 아직 설정되지 않았습니다",
  retry: "잠시 후 다시 시도해 주세요",
  server: "서버 오류",
} as const;

export interface Subscription {
  email: string;
  source: "home";
  consentVersion: string;
  consentedAt: string;
}

export type ValidationResult =
  | { ok: true; bot: false; value: Subscription }
  | { ok: true; bot: true }
  | { ok: false; field: "body" | "email" | "consent"; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateSubscription(input: unknown, now: Date = new Date()): ValidationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, field: "body", error: NEWSLETTER_MESSAGES.body };
  }
  const b = input as Record<string, unknown>;

  // 허니팟: 사람에게는 보이지 않는 필드. 채워져 있으면 저장하지 않고 성공처럼 응답합니다.
  if (typeof b.website === "string" && b.website.trim() !== "") return { ok: true, bot: true };

  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return { ok: false, field: "email", error: NEWSLETTER_MESSAGES.email };
  }
  if (b.consent !== true) return { ok: false, field: "consent", error: NEWSLETTER_MESSAGES.consent };

  return {
    ok: true,
    bot: false,
    value: { email, source: "home", consentVersion: CONSENT_VERSION, consentedAt: now.toISOString() },
  };
}
```

- [ ] **Step 5: 통과 확인**

```bash
npm test
```

예상 결과: `ℹ tests 6`, `ℹ pass 6`, `ℹ fail 0`.

- [ ] **Step 6: 커밋**

```bash
git add package.json tests/newsletter.test.mjs src/lib/newsletter.ts
git commit -m "feat(newsletter): 구독 입력 검증 모듈과 테스트"
```

---

## Task 2 — 저장·전달 모듈 (TDD)

소비: Task 1의 `Subscription` 타입(`import type`으로만 가져온다. 실행 시 지워지므로 Node 테스트에서 확장자 문제가 없다).
산출물: `saveLocal`, `sendToWebhook`, `saveSubscription`, `subscriberKey`, `NewsletterStoreError`, `StoreOptions { env?, fetchImpl?, localFile?, timeoutMs? }`.

- [ ] **Step 1: `.gitignore`에 dev 저장소 제외 추가** — 파일 끝에 다음을 덧붙인다.

```
# 뉴스레터 로컬 dev 저장소 (실제 이메일이 들어갈 수 있음 — 커밋 금지)
/.data/
```

- [ ] **Step 2: 실패하는 테스트 작성** — `tests/newsletter-store.test.mjs`

```js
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
```

- [ ] **Step 3: 실패 확인**

```bash
npm test
```

예상 결과: `newsletter-store.test.mjs`가 `ERR_MODULE_NOT_FOUND` (`src/lib/newsletter-store.ts`)로 실패한다. 출력 끝이 `ℹ tests 7`, `ℹ pass 6`, `ℹ fail 1`이다(Task 1 테스트 6개는 계속 통과).

- [ ] **Step 4: 최소 구현** — `src/lib/newsletter-store.ts`

```ts
import fs from "fs";
import path from "path";
import { createHash } from "crypto";
import type { Subscription } from "./newsletter";

export interface SaveResult {
  mode: "local" | "webhook";
  duplicate: boolean;
}

/** 로그에 남기는 원인 분류 — 이메일·시크릿은 담지 않습니다 */
export type StoreFailure = "not_configured" | "network" | "bad_status" | "bad_response" | "rejected";

export class NewsletterStoreError extends Error {
  status: 502 | 503;
  reason: StoreFailure;
  constructor(status: 502 | 503, reason: StoreFailure) {
    super(`newsletter store failed: ${reason}`);
    this.status = status;
    this.reason = reason;
  }
}

type Env = Record<string, string | undefined>;

export interface StoreOptions {
  env?: Env;
  fetchImpl?: typeof fetch;
  localFile?: string;
  timeoutMs?: number;
}

/** 중복 방지 키 — 정규화된 이메일의 sha256 hex */
export function subscriberKey(email: string): string {
  return createHash("sha256").update(email).digest("hex");
}

export const DEFAULT_LOCAL_FILE = path.join(process.cwd(), ".data", "newsletter-subscribers.jsonl");

/** dev 전용: JSONL 파일에 한 줄씩 저장, 같은 키가 이미 있으면 저장하지 않음 */
export function saveLocal(sub: Subscription, file: string = DEFAULT_LOCAL_FILE): SaveResult {
  const key = subscriberKey(sub.email);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) {
    const exists = fs
      .readFileSync(file, "utf8")
      .split("\n")
      .filter(Boolean)
      .some((line) => {
        try {
          return JSON.parse(line).key === key;
        } catch {
          return false;
        }
      });
    if (exists) return { mode: "local", duplicate: true };
  }
  fs.appendFileSync(file, JSON.stringify({ key, ...sub }) + "\n");
  return { mode: "local", duplicate: false };
}

/**
 * 구글 Apps Script 웹앱으로 전달.
 * Apps Script 는 요청 헤더를 읽지 못하고 HTTP 상태 코드를 정할 수 없으므로
 * 시크릿은 본문에 담고, 결과는 응답 본문 {ok, duplicate} 로 판정합니다.
 * /exec 응답은 302 리다이렉트이며 fetch 기본값(redirect: "follow")으로 따라갑니다.
 */
export async function sendToWebhook(sub: Subscription, opts: StoreOptions = {}): Promise<SaveResult> {
  const env = opts.env ?? process.env;
  const url = env.NEWSLETTER_WEBHOOK_URL;
  const secret = env.NEWSLETTER_WEBHOOK_SECRET;
  if (!url || !secret) throw new NewsletterStoreError(503, "not_configured");

  const fetchImpl = opts.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret, key: subscriberKey(sub.email), ...sub }),
      redirect: "follow",
      signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
    });
  } catch {
    throw new NewsletterStoreError(502, "network");
  }
  if (!res.ok) throw new NewsletterStoreError(502, "bad_status");

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new NewsletterStoreError(502, "bad_response");
  }
  if (!data || typeof data !== "object") throw new NewsletterStoreError(502, "bad_response");
  const d = data as { ok?: unknown; duplicate?: unknown };
  if (d.ok !== true) throw new NewsletterStoreError(502, "rejected");
  return { mode: "webhook", duplicate: d.duplicate === true };
}

/** dev + 웹훅 미설정 → 로컬 파일. 그 외 → 웹훅 (dev 에서도 웹훅을 설정하면 연동 테스트 가능) */
export async function saveSubscription(sub: Subscription, opts: StoreOptions = {}): Promise<SaveResult> {
  const env = opts.env ?? process.env;
  if (env.NODE_ENV === "development" && !env.NEWSLETTER_WEBHOOK_URL) return saveLocal(sub, opts.localFile);
  return sendToWebhook(sub, opts);
}
```

- [ ] **Step 5: 통과 확인**

```bash
npm test
```

예상 결과: `ℹ tests 14`, `ℹ pass 14`, `ℹ fail 0`. 그중 `실제 fetch 로 Apps Script 식 302 리다이렉트를 따라가 JSON 을 읽는다`가 통과해야 한다.

- [ ] **Step 6: 커밋**

```bash
git add .gitignore tests/newsletter-store.test.mjs src/lib/newsletter-store.ts
git commit -m "feat(newsletter): 로컬 저장·Apps Script 웹훅 전달 모듈과 중복 방지"
```

---

## Task 3 — Apps Script 수신 예시 (TDD, 구글 서비스 가짜 객체)

소비: Task 2가 보내는 요청 본문 `{ secret, key, email, source, consentVersion, consentedAt }`.
산출물: Task 2가 해석하는 응답 본문 `{ok, duplicate}` / `{ok:false, error}`. 시트 탭 `subscribers`, 열 `consented_at | email | source | consent_version | received_at`.

- [ ] **Step 1: 실패하는 테스트 작성** — `tests/newsletter-apps-script.test.mjs`

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// scripts/newsletter-apps-script.gs 를 구글 서비스 가짜 객체 위에서 실행합니다 (실제 시트 검증은 README 절차로 별도).
function loadAppsScript({ secret = "test-secret", lockOk = true } = {}) {
  const rows = [];
  const lock = { acquired: 0, released: 0 };
  const sheet = {
    appendRow: (r) => rows.push(Array.from(r)), // vm 컨텍스트 배열을 현재 realm 배열로 복사
    getLastRow: () => rows.length,
    getRange: (row, col, numRows) => ({
      getValues: () => rows.slice(row - 1, row - 1 + numRows).map((r) => [String(r[col - 1]).replace(/^'/, "")]),
    }),
  };
  let created = false;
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
```

- [ ] **Step 2: 실패 확인**

```bash
npm test
```

예상 결과: `newsletter-apps-script.test.mjs`의 5개가 `ENOENT ... scripts/newsletter-apps-script.gs`로 실패한다. 출력 끝이 `ℹ tests 19`, `ℹ pass 14`, `ℹ fail 5`이다.

- [ ] **Step 3: 구현** — `scripts/newsletter-apps-script.gs`

Apps Script 런타임과 수강생 복사 편의를 위해 `var`·함수 선언만 쓴다. `.gs`는 ESLint 대상이 아니다.

```js
/**
 * TEFCAS 콘텐츠 사이트 — 뉴스레터 구독 수신 웹앱 (구글 Apps Script 완성 예시)
 *
 * 사이트 POST /api/newsletter 가 이 웹앱으로 보내는 JSON:
 *   { secret, key, email, source, consentVersion, consentedAt }
 * 응답 (Apps Script 는 HTTP 상태 코드를 정할 수 없어 항상 200, 결과는 본문으로 판정):
 *   { ok: true, duplicate: false }   새 행 추가
 *   { ok: true, duplicate: true }    이미 있는 이메일 — 행을 추가하지 않음
 *   { ok: false, error: "..." }      거부 (unauthorized | bad_request | busy)
 *
 * 설정: 프로젝트 설정 → 스크립트 속성에 NEWSLETTER_SECRET 추가
 *       (사이트의 NEWSLETTER_WEBHOOK_SECRET 과 같은 값)
 * 배포: 배포 → 새 배포 → 웹 앱, 실행 사용자 "나", 액세스 권한 "모든 사용자"
 */
var SHEET_NAME = "subscribers";
var HEADER = ["consented_at", "email", "source", "consent_version", "received_at"];

function doPost(e) {
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: "bad_request" });
  }

  var secret = PropertiesService.getScriptProperties().getProperty("NEWSLETTER_SECRET");
  if (!secret || !data || data.secret !== secret) return json_({ ok: false, error: "unauthorized" });

  var email = String(data.email || "").trim().toLowerCase();
  if (email.indexOf("@") < 1) return json_({ ok: false, error: "bad_request" });

  // 동시에 같은 이메일이 들어와도 한 행만 남도록 잠금 안에서 검사·추가합니다.
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return json_({ ok: false, error: "busy" });
  try {
    var sheet = getSheet_();
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      var emails = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
      for (var i = 0; i < emails.length; i++) {
        if (String(emails[i][0]).trim().toLowerCase() === email) return json_({ ok: true, duplicate: true });
      }
    }
    sheet.appendRow([text_(data.consentedAt), text_(email), text_(data.source), text_(data.consentVersion), new Date()]);
    return json_({ ok: true, duplicate: false });
  } finally {
    lock.releaseLock();
  }
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADER);
  }
  return sheet;
}

/** 수식 주입 방지 — = + - @ 로 시작하는 값은 앞에 ' 를 붙여 문자열로 저장합니다 */
function text_(value) {
  var s = String(value == null ? "" : value);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
```

- [ ] **Step 4: 통과 확인**

```bash
npm test
```

예상 결과: `ℹ tests 19`, `ℹ pass 19`, `ℹ fail 0`.

- [ ] **Step 5: 커밋**

```bash
git add tests/newsletter-apps-script.test.mjs scripts/newsletter-apps-script.gs
git commit -m "feat(newsletter): 구글 시트 Apps Script 수신 예시와 테스트"
```

---

## Task 4 — API 라우트 `POST /api/newsletter`

소비: Task 1 `validateSubscription`, `NEWSLETTER_MESSAGES`, Task 2 `saveSubscription`, `NewsletterStoreError`.
산출물: Task 간 인터페이스 표의 Task 4 HTTP 계약. 구조는 `src/app/api/posts/route.ts`를 따른다.

- [ ] **Step 1: 구현** — `src/app/api/newsletter/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server";
import { NEWSLETTER_MESSAGES, validateSubscription } from "@/lib/newsletter";
import { NewsletterStoreError, saveSubscription } from "@/lib/newsletter-store";

// 신규·중복 모두 같은 200 {status:"ok"} 로 응답합니다 (가입 여부 비노출).
// 로그에는 상태 코드와 원인 분류만 남기고 이메일·시크릿은 남기지 않습니다.
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: NEWSLETTER_MESSAGES.body, field: "body" }, { status: 422 });
  }

  const v = validateSubscription(body);
  if (!v.ok) return NextResponse.json({ error: v.error, field: v.field }, { status: 422 });
  if (v.bot) return NextResponse.json({ status: "ok" });

  try {
    await saveSubscription(v.value);
    return NextResponse.json({ status: "ok" });
  } catch (err) {
    if (err instanceof NewsletterStoreError) {
      console.error(`[newsletter] ${err.status} ${err.reason}`);
      const error = err.status === 503 ? NEWSLETTER_MESSAGES.notConfigured : NEWSLETTER_MESSAGES.retry;
      return NextResponse.json({ error }, { status: err.status });
    }
    console.error("[newsletter] 500 unexpected");
    return NextResponse.json({ error: NEWSLETTER_MESSAGES.server }, { status: 500 });
  }
}
```

- [ ] **Step 2: 빌드 확인**

```bash
npm run lint && npm run build
```

예상 결과: lint 출력에 오류가 없다. build가 성공하고 라우트 목록에 `ƒ /api/newsletter`가 있다.

- [ ] **Step 3: dev curl 검증** — 터미널 A에서 `npm run dev`(백그라운드)를 띄우고 `Ready`를 확인한 뒤, 터미널 B에서 실행한다. `.env.local`에 `NEWSLETTER_WEBHOOK_URL`이 없어야 로컬 파일 경로를 탄다.

```bash
grep -c '^NEWSLETTER_WEBHOOK_URL=' .env.local   # 0
rm -f .data/newsletter-subscribers.jsonl
H='content-type: application/json'; U=http://localhost:3000/api/newsletter
curl -s -w ' %{http_code}\n' -X POST $U -H "$H" -d '{"email":"test+nl1@example.com","consent":true}'
curl -s -w ' %{http_code}\n' -X POST $U -H "$H" -d '{"email":" TEST+nl1@example.com","consent":true}'
curl -s -w ' %{http_code}\n' -X POST $U -H "$H" -d '{"email":"test+nl2@example.com"}'
curl -s -w ' %{http_code}\n' -X POST $U -H "$H" -d '{"email":"bot@example.com","consent":true,"website":"x"}'
curl -s -w ' %{http_code}\n' -X POST $U -H "$H" -d 'not-json'
wc -l < .data/newsletter-subscribers.jsonl
git status --short | grep -c '.data'   # 0
```

예상 결과(순서대로):

```
{"status":"ok"} 200
{"status":"ok"} 200
{"error":"수신 동의가 필요합니다","field":"consent"} 422
{"status":"ok"} 200
{"error":"요청 형식이 올바르지 않습니다","field":"body"} 422
1
0
```

dev 서버 로그에는 `POST /api/newsletter 200/422`만 찍히고 `example.com`이 나오지 않아야 한다. 확인 후 dev 서버를 끄고 `rm -rf .data`로 지운다.

- [ ] **Step 4: 커밋**

```bash
git add src/app/api/newsletter/route.ts
git commit -m "feat(newsletter): POST /api/newsletter"
```

---

## Task 5 — `site.config.ts` 슬롯

산출물: `siteConfig.newsletter` (Task 간 인터페이스 표 Task 5). 이 Task만으로 화면은 바뀌지 않는다.

- [ ] **Step 1: 인터페이스 필드 추가**

`site.config.ts`에서 아래 문자열(파일에 정확히 1회 있음)을

```
  hero: { video: string | null; poster: string };
}
```

다음으로 바꾼다.

```
  hero: { video: string | null; poster: string };
  /** 홈 뉴스레터 구독 섹션. enabled 가 false 면 렌더하지 않습니다. 문구는 가안 — copywriter 확정 전 */
  newsletter: {
    enabled: boolean;
    title: string;
    description: string;
    consentText: string;
    privacyHref: string | null;
    successText: string;
  };
}
```

- [ ] **Step 2: 기본값 추가**

`site.config.ts`에서 아래 문자열(파일에 정확히 1회 있음)을

```
    poster: "/images/tefcas-hero-poster.png",
  },
};
```

다음으로 바꾼다.

```
    poster: "/images/tefcas-hero-poster.png",
  },
  newsletter: {
    // 뉴스레터 구독 실습 슬롯. 구글 시트 Apps Script 웹훅을 연결한 뒤 true 로 바꿉니다 (README 참고).
    // 문구는 가안입니다. 동의 문구를 바꾸면 src/lib/newsletter.ts 의 CONSENT_VERSION 도 올립니다.
    enabled: false,
    title: "퍼포먼스CRM 노트 받아보기",
    description: "새 글과 리포트가 올라오면 이메일로 알려 드립니다.",
    consentText:
      "[필수] 뉴스레터 발송을 위해 이메일 주소를 수집·이용하는 데 동의합니다. 수신을 거부할 때까지 보관하며, 메일 하단 링크로 언제든 수신을 거부할 수 있습니다.",
    privacyHref: null,
    successText: "구독 신청을 받았습니다.",
  },
};
```

- [ ] **Step 3: 빌드 확인**

```bash
npm run lint && npm run build && npm test
```

예상 결과: lint 오류 0, build 성공, `ℹ pass 19`.

- [ ] **Step 4: 커밋**

```bash
git add site.config.ts
git commit -m "feat(newsletter): site.config 구독 슬롯 (기본 비활성, 문구 가안)"
```

---

## Task 6 — 폼·섹션 컴포넌트와 홈 배치

소비: Task 4 HTTP 계약, Task 5 `siteConfig.newsletter`, Task 1 `NEWSLETTER_MESSAGES`.
산출물: `NewsletterForm`(props: `consentText`, `privacyHref`, `successText`), `NewsletterSection`(props 없음, `enabled` false면 `null`).
색은 토큰 유틸리티(`bg-card` `border-line` `text-ink` `text-ink-sub` `text-ink-muted` `bg-primary` `hover:bg-primary-dark` `text-card` `text-primary` `text-success` `text-error` `rounded-ui` `rounded-card`)만 쓴다. 초점 표시는 `globals.css`의 전역 `:focus-visible`이 처리한다.

- [ ] **Step 1: 클라이언트 폼** — `src/components/NewsletterForm.tsx`

동의 체크박스에는 `defaultChecked`를 넣지 않는다(기본 체크 해제).

```tsx
"use client";

import { useState, type FormEvent } from "react";
import { NEWSLETTER_MESSAGES } from "@/lib/newsletter";

type State = "idle" | "submitting" | "success" | "error";

export interface NewsletterFormProps {
  consentText: string;
  privacyHref: string | null;
  successText: string;
}

export default function NewsletterForm({ consentText, privacyHref, successText }: NewsletterFormProps) {
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "submitting") return; // 중복 클릭 방지
    const form = e.currentTarget;
    const fd = new FormData(form);

    setState("submitting");
    setMessage("");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: fd.get("email"),
          consent: fd.get("consent") === "on",
          website: fd.get("website") ?? "",
        }),
      });
      const data: { error?: unknown } = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState("error");
        setMessage(typeof data.error === "string" ? data.error : NEWSLETTER_MESSAGES.retry);
        return;
      }
      setState("success");
      setMessage(successText);
      form.reset();
    } catch {
      setState("error");
      setMessage(NEWSLETTER_MESSAGES.retry);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="newsletter-email" className="sr-only">
          이메일 주소
        </label>
        <input
          id="newsletter-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="이메일 주소"
          className="flex-1 rounded-ui border border-line bg-card px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted"
        />
        <button
          type="submit"
          disabled={state === "submitting"}
          className="rounded-ui bg-primary px-5 py-2.5 text-sm font-bold text-card hover:bg-primary-dark disabled:opacity-60"
        >
          {state === "submitting" ? "보내는 중" : "구독하기"}
        </button>
      </div>
      {/* 허니팟 — 사람에게 보이지 않고 키보드 초점도 가지 않음 */}
      <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <label className="flex items-start gap-2 text-xs leading-relaxed text-ink-sub">
        <input name="consent" type="checkbox" required className="mt-0.5" />
        <span>
          {consentText}
          {privacyHref && (
            <>
              {" "}
              <a href={privacyHref} className="underline hover:text-primary">
                개인정보처리방침
              </a>
            </>
          )}
        </span>
      </label>
      <p role="status" aria-live="polite" className={`min-h-5 text-sm ${state === "error" ? "text-error" : "text-success"}`}>
        {message}
      </p>
    </form>
  );
}
```

- [ ] **Step 2: 섹션 래퍼** — `src/components/NewsletterSection.tsx`

```tsx
import { siteConfig } from "@config";
import NewsletterForm from "@/components/NewsletterForm";

/**
 * 뉴스레터 구독 실습 슬롯.
 * site.config.ts 의 newsletter.enabled 가 false 인 동안 아무것도 렌더하지 않습니다.
 * 연결 방법: README 「뉴스레터 구독 슬롯」, 수신 예시: scripts/newsletter-apps-script.gs
 */
export default function NewsletterSection() {
  const cfg = siteConfig.newsletter;
  if (!cfg.enabled) return null;
  return (
    <section className="container-page py-16">
      <div className="rounded-card border border-line bg-card p-8 md:p-10">
        <p className="eyebrow mb-3">뉴스레터</p>
        <h2 className="font-display text-2xl font-bold text-primary">{cfg.title}</h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-sub">{cfg.description}</p>
        <div className="mt-6 max-w-xl">
          <NewsletterForm consentText={cfg.consentText} privacyHref={cfg.privacyHref} successText={cfg.successText} />
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 3: 홈 import 추가**

`src/app/page.tsx`에서 아래 문자열(파일에 정확히 1회 있음)을

```
import ImageSlot from "@/components/ImageSlot";
```

다음으로 바꾼다.

```
import ImageSlot from "@/components/ImageSlot";
import NewsletterSection from "@/components/NewsletterSection";
```

- [ ] **Step 4: 홈 리포트 섹션 뒤 배치**

`src/app/page.tsx`에서 아래 문자열(파일에 정확히 1회 있음)을

```
          </div>
        )}
      </section>
    </>
  );
}
```

다음으로 바꾼다.

```
          </div>
        )}
      </section>

      {/* 뉴스레터 구독 (실습 슬롯 — site.config.ts newsletter.enabled) */}
      <NewsletterSection />
    </>
  );
}
```

- [ ] **Step 5: 빌드와 비활성 확인**

```bash
npm run lint && npm run build && npm test
```

예상 결과: lint 오류 0, build 성공, `ℹ pass 19`. 이어서 `npm run dev`를 띄운 상태에서:

```bash
curl -s localhost:3000 | grep -c newsletter-email   # 0
```

- [ ] **Step 6: 활성 상태 수동 확인 (로컬 전용, 커밋 금지)**

`site.config.ts`의 `newsletter.enabled`를 `true`로 바꾼다. dev 서버가 다시 컴파일한 뒤:

```bash
curl -s localhost:3000 | grep -c newsletter-email   # 1
```

브라우저(http://localhost:3000, 홈 맨 아래)에서 확인한다.
1. 동의하지 않고 `test+nl1@example.com`을 제출하면 빨간 글씨로 「수신 동의가 필요합니다」가 나온다.
2. `abc`처럼 형식이 틀린 주소를 넣고 동의해 제출하면 「이메일 주소 형식을 확인해 주세요」가 나온다.
3. 동의하고 `test+nl1@example.com`을 제출하면 초록 글씨로 「구독 신청을 받았습니다.」가 나오고 입력칸과 체크박스가 비워진다. `.data/newsletter-subscribers.jsonl`이 1줄이다.
4. 같은 주소로 다시 제출해도 같은 성공 문구가 나오고, 파일은 여전히 1줄이다.
5. Tab 키만으로 이메일 → 구독하기 버튼 → 동의 체크박스 순서로 초점이 이동하고 파란 초점 테두리가 보인다. 허니팟에는 초점이 가지 않는다.
6. 모바일 폭(375px)에서 입력칸과 버튼이 세로로 쌓인다.

확인 후 `enabled`를 `false`로 되돌리고 `rm -rf .data`, dev 서버를 끈다.

```bash
git diff --stat site.config.ts   # 출력 없음 (되돌림 확인)
```

- [ ] **Step 7: 커밋**

```bash
git add src/components/NewsletterForm.tsx src/components/NewsletterSection.tsx src/app/page.tsx
git commit -m "feat(newsletter): 구독 폼·섹션과 홈 배치 (기본 비활성)"
```

---

## Task 7 — README·AGENTS 안내

산출물: 수강생이 README만 보고 시트를 연결할 수 있는 절차. 아래 앵커 문자열은 원본에 각각 정확히 1회 있음을 확인했다.

- [ ] **Step 1: README 슬롯 표에 행 추가**

`README.md`에서 아래 문자열(파일에 정확히 1회 있음)을

```
| 대시보드 임베드 | 실적 리포트에 BI 대시보드 연결 | `dashboardUrl` frontmatter |
```

다음으로 바꾼다.

```
| 대시보드 임베드 | 실적 리포트에 BI 대시보드 연결 | `dashboardUrl` frontmatter |
| 뉴스레터 구독 | 홈 하단 구독 폼을 내 구글 시트에 연결 | `site.config.ts` `newsletter`, `scripts/newsletter-apps-script.gs` |
```

- [ ] **Step 2: README에 「뉴스레터 구독 슬롯」 절 추가** — `## Vercel 배포` 줄 바로 앞에 다음을 넣는다(마지막 빈 줄 포함).

```markdown
## 뉴스레터 구독 슬롯

홈 하단에 이메일 구독 폼을 켜는 실습입니다. 기본값은 꺼져 있습니다(`site.config.ts` → `newsletter.enabled: false`).
폼은 `POST /api/newsletter`로 보내고, 서버가 검증한 뒤 아래 위치에 저장합니다.

| 환경 | 저장 위치 |
| --- | --- |
| 로컬 dev, 웹훅 미설정 | `.data/newsletter-subscribers.jsonl` (gitignore — 커밋하지 않습니다) |
| 웹훅 설정 (로컬·배포) | 내 구글 시트 (Apps Script 웹앱) |
| 배포, 웹훅 미설정 | 503 「구독 연동이 아직 설정되지 않았습니다」 |

구글 시트 연결 순서:

1. 구글 시트를 새로 만들고 **확장 프로그램 → Apps Script**를 엽니다.
2. `scripts/newsletter-apps-script.gs` 내용을 전부 붙여 넣고 저장합니다.
3. **프로젝트 설정 → 스크립트 속성**에 `NEWSLETTER_SECRET`을 추가합니다. 값은 `openssl rand -hex 32`로 만듭니다.
4. **배포 → 새 배포 → 웹 앱**을 고르고, 실행 사용자 「나」, 액세스 권한 「모든 사용자」로 배포한 뒤 `/exec`로 끝나는 URL을 복사합니다.
5. Vercel 환경변수에 `NEWSLETTER_WEBHOOK_URL`(4번 URL)과 `NEWSLETTER_WEBHOOK_SECRET`(3번 값)을 넣습니다. 로컬에서 시트 연동을 시험하려면 `.env.local`에 같은 두 줄을 넣습니다.
6. `site.config.ts`에서 `newsletter.enabled`를 `true`로 바꾸고 배포합니다.
7. 테스트용 주소로 구독해 시트의 `subscribers` 탭에 행이 생기는지 확인합니다. 같은 주소를 다시 넣으면 행이 늘지 않아야 합니다.

- 신규와 중복 모두 같은 성공 문구를 보여 줍니다(가입 여부를 드러내지 않기 위해서).
- 두 환경변수는 서버 전용입니다. `NEXT_PUBLIC_`을 붙이지 않습니다.
- 동의 문구는 가안입니다. 문구를 바꾸면 `src/lib/newsletter.ts`의 `CONSENT_VERSION`도 올립니다.
```

- [ ] **Step 3: README Vercel 환경변수 안내**

`README.md`에서 아래 문자열(파일에 정확히 1회 있음)을

```
3. 필요할 때만 `NEXT_PUBLIC_DASHBOARD_HOST_ALLOWLIST`에 허용할 대시보드 호스트를 쉼표로 적습니다.
```

다음으로 바꾼다.

```
3. 필요할 때만 `NEXT_PUBLIC_DASHBOARD_HOST_ALLOWLIST`에 허용할 대시보드 호스트를 쉼표로 적습니다.
   뉴스레터 슬롯을 켤 때만 `NEWSLETTER_WEBHOOK_URL`, `NEWSLETTER_WEBHOOK_SECRET`을 추가합니다(「뉴스레터 구독 슬롯」 참고).
```

- [ ] **Step 4: README 문제 해결 표**

`README.md`에서 아래 문자열(파일에 정확히 1회 있음)을

```
| 발행 API 500 (배포) | `GITHUB_TOKEN`·`GITHUB_REPO`가 Vercel에 설정됐는지 |
```

다음으로 바꾼다.

```
| 발행 API 500 (배포) | `GITHUB_TOKEN`·`GITHUB_REPO`가 Vercel에 설정됐는지 |
| 구독 503 (배포) | `NEWSLETTER_WEBHOOK_URL`·`NEWSLETTER_WEBHOOK_SECRET`이 Vercel에 설정됐는지 |
| 구독 502 | 시트 스크립트 속성 `NEWSLETTER_SECRET`이 같은 값인지, 웹앱 액세스 권한이 「모든 사용자」인지, 코드 수정 후 새 버전으로 다시 배포했는지 |
```

- [ ] **Step 5: AGENTS 슬롯 표**

`AGENTS.md`에서 아래 문자열(파일에 정확히 1회 있음)을

```
| CTA/SNS | 외부 행동 유도 링크 활성화 | `site.config.ts`, `CtaSlot` |
```

다음으로 바꾼다.

```
| CTA/SNS | 외부 행동 유도 링크 활성화 | `site.config.ts`, `CtaSlot` |
| 뉴스레터 구독 | 홈 하단 구독 폼을 구글 시트 웹훅에 연결 | `site.config.ts` `newsletter`, `NEWSLETTER_WEBHOOK_URL`·`NEWSLETTER_WEBHOOK_SECRET`, `scripts/newsletter-apps-script.gs` |
```

- [ ] **Step 6: AGENTS 환경변수 목록**

`AGENTS.md`에서 아래 문자열(파일에 정확히 1회 있음)을

```
- `NEXT_PUBLIC_DASHBOARD_HOST_ALLOWLIST`: 선택, iframe 허용 호스트 제한
```

다음으로 바꾼다.

```
- `NEXT_PUBLIC_DASHBOARD_HOST_ALLOWLIST`: 선택, iframe 허용 호스트 제한
- `NEWSLETTER_WEBHOOK_URL`: 선택, 뉴스레터 구독을 받을 Apps Script 웹앱 `/exec` URL. 없으면 dev는 `.data/`에 저장, 배포는 503
- `NEWSLETTER_WEBHOOK_SECRET`: 선택, Apps Script 스크립트 속성 `NEWSLETTER_SECRET`과 같은 값 (서버 전용, `NEXT_PUBLIC_` 금지)
```

- [ ] **Step 7: AGENTS 명령 표**

`AGENTS.md`에서 아래 문자열(파일에 정확히 1회 있음)을

```
| `npm run build` | 프로덕션 빌드 — 이 저장소의 기본 테스트 |
```

다음으로 바꾼다.

```
| `npm run build` | 프로덕션 빌드 — 이 저장소의 기본 테스트 |
| `npm test` | 단위 테스트 (`node --test`, Node 22.18 이상) |
```

- [ ] **Step 8: 확인과 커밋**

```bash
grep -c 'NEWSLETTER_WEBHOOK_URL' README.md AGENTS.md   # README.md:3, AGENTS.md:2
grep -c '뉴스레터 구독 슬롯' README.md                      # 2
npm run build
git add README.md AGENTS.md
git commit -m "docs(newsletter): 구글 시트 연결 절차와 환경변수 안내"
```

---

## Task 8 — 최종 검증 (구현 완료 기준)

- [ ] **Step 1: 전체 명령**

```bash
npm test            # ℹ tests 19, ℹ pass 19, ℹ fail 0
npm run lint        # 오류 0
npm run build       # 성공, ƒ /api/newsletter
grep -n 'enabled: false' site.config.ts   # cta 와 newsletter 두 곳
git status --short  # ' D .env.example' 과 '?? .hermes/' 만 남음 (.data 없음)
git log --oneline -8
```

- [ ] **Step 2: 보고** — 「구현 완료·테스트 통과」로 보고한다. 「연동 확인」(Task 9)과 「운영 적용」(범위 밖)은 아직 아님을 함께 적는다.

---

## Task 9 — 실제 Apps Script 연동 확인 (사용자 승인 후에만)

구글 계정으로 테스트 시트를 만들고 웹앱을 배포해야 하므로, 시작 전에 사용자 승인을 받는다. 테스트 주소만 쓴다. 시크릿 값은 대화·로그·커밋에 남기지 않는다.

- [ ] **Step 1:** README 「뉴스레터 구독 슬롯」 1~4번으로 테스트 시트·웹앱을 만든다.
- [ ] **Step 2:** `.env.local`에 `NEWSLETTER_WEBHOOK_URL`, `NEWSLETTER_WEBHOOK_SECRET` 두 줄을 넣고 `npm run dev`를 다시 띄운다.
- [ ] **Step 3:** 확인한다.

```bash
H='content-type: application/json'; U=http://localhost:3000/api/newsletter
curl -s -w ' %{http_code}\n' -X POST $U -H "$H" -d '{"email":"test+nl9@example.com","consent":true}'   # {"status":"ok"} 200
curl -s -w ' %{http_code}\n' -X POST $U -H "$H" -d '{"email":"test+nl9@example.com","consent":true}'   # {"status":"ok"} 200
ls .data 2>/dev/null | wc -l                                                                           # 0 (파일 저장 경로를 타지 않음)
```

시트 `subscribers` 탭에 헤더 1행과 데이터 1행만 있어야 한다. 이것으로 「302 리다이렉트 후 JSON 수신」 가정이 실제 환경에서 확정된다.
- [ ] **Step 4:** Apps Script 스크립트 속성의 `NEWSLETTER_SECRET`을 잠시 다른 값으로 바꾸고 같은 curl을 보내면 `{"error":"잠시 후 다시 시도해 주세요"} 502`, dev 로그에 `[newsletter] 502 rejected`가 찍힌다. 확인 후 원래 값으로 되돌린다.
- [ ] **Step 5:** `.env.local`에서 두 줄을 지우고 테스트 시트의 데이터 행을 삭제한다. 결과(성공·실패, 확인 날짜)를 보고에 「연동 확인」으로 적는다.

실패 시 복구: 502 `bad_response`면 웹앱 액세스 권한이 「모든 사용자」인지, 코드 수정 뒤 「새 버전」으로 다시 배포했는지 확인한다. 502 `network`면 URL이 `/exec`로 끝나는지 확인한다.

---

## Risks / tradeoffs

- 배포 환경 중복 방지는 Apps Script 잠금·이메일 열 검사가 맡는다. 구독자가 수천 행이 되면 매 요청 전체 열을 읽어 느려질 수 있다. 실습 규모에서는 문제 없다고 보고 1차 범위에서 최적화하지 않는다.
- Apps Script 웹앱은 「모든 사용자」 접근이어야 한다. URL이 알려지면 누구나 POST할 수 있으므로 본문 시크릿 검사가 유일한 인증이다.
- 레이트 리밋이 없다. 방어는 허니팟뿐이다(설계 범위 밖).
- 사이트 API는 `enabled:false`여도 요청을 받는다. 설계에 게이트가 없어 그대로 두며, 웹훅 env가 없으면 배포에서는 503이다.
- `npm test`는 Node 22.18 이상이 필요하다. `engines`는 `>=20`이며 런타임 코드에는 영향이 없다.
- README 시작 절차 6번(`cp .env.example .env.local`)은 `.env.example` 삭제 유지 결정으로 깨진 상태다. 이번 범위 밖이며 기록만 한다.

## 연결 필요 (구현은 가안으로 진행)

- 동의·성공 문구: copywriter. 문구를 바꾸면 `CONSENT_VERSION`을 올린다.
- 동의 문구 법적 요건: planner(필요 시 법무). 단정하지 않는다.
- 섹션 시각 검토: designer.

## 자체 점검

- 설계 커버리지: 목적·위치·입력·기본 비활성(Task 5·6) / 검증(Task 1) / dev 파일·웹훅 경로·중복 방지(Task 2·3) / 오류 표 전 항목(Task 1·2·4 테스트와 curl) / 로그 비노출(Task 4 Step 3) / 문서·환경변수(Task 7) / 테스트·완료 기준 1~5(Task 8·9). 범위 밖 항목은 어떤 Task에도 없다.
- 빈칸 검사: TBD·TODO·「적절히 처리」류 문구 없음. 모든 코드는 사전 검증 복사본에서 실행한 원문이다.
- 이름·타입 일관성: `Subscription`, `NEWSLETTER_MESSAGES`, `NewsletterStoreError.reason`, `saveSubscription(sub, opts)`, 웹훅 본문·응답 필드가 Task 1~4·6과 인터페이스 표에서 같다.
- 설계와 다른 점: 설계 5절의 수동 4번 「목 서버로 Apps Script 응답 계약 검증」을 자동 테스트 두 개로 대신한다. 하나는 Task 2의 실제 fetch + 302 목 서버 테스트이고, 다른 하나는 Task 3의 `.gs`를 가짜 구글 서비스 위에서 실행하는 테스트다. 시크릿 불일치·중복 경우를 모두 포함하므로 검증 범위는 줄지 않는다.
