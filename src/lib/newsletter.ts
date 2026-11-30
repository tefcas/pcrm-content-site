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
