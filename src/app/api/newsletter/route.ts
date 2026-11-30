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
