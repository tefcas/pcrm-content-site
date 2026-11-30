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
