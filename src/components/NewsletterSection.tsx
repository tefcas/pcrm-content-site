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
