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
