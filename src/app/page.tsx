import Hero from "@/components/Hero";
import SectionHeading from "@/components/SectionHeading";
import PostCard from "@/components/PostCard";
import ReportCard from "@/components/ReportCard";
import ImageSlot from "@/components/ImageSlot";
import NewsletterSection from "@/components/NewsletterSection";
import { siteConfig } from "@config";
import { getAll } from "@/lib/content";

// 퍼포먼스CRM 고객 여정 — Value Creation MOC(퍼포먼스CRM 소개서 노트) 기준
const journey = [
  { step: "01", name: "광고 유입", body: "유입 키워드·매체·소재에 맞춰 랜딩 메시지를 다르게 보여 줍니다." },
  { step: "02", name: "연락처 확보", body: "체류·이탈 시점에 받을 가치를 제안하고, 동의를 받아 연락처를 남기게 합니다." },
  { step: "03", name: "재방문", body: "떠난 방문자가 바로가기·앱 등으로 다시 돌아올 길을 만듭니다." },
  { step: "04", name: "고객 육성", body: "구매 준비가 될 때까지 단계에 맞는 정보를 이메일·문자로 이어 보냅니다." },
  { step: "05", name: "구매·재구매", body: "구매 뒤에도 관계를 이어 다시 찾게 하고, 단계별 지표로 확인합니다." },
];

export default function Home() {
  const posts = getAll("posts").slice(0, 3);
  const reports = getAll("reports").slice(0, 2);
  return (
    <>
      <Hero />

      {/* 문제 정의 스트립 */}
      <section className="container-page py-24">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <p className="eyebrow mb-3">왜 퍼포먼스CRM인가</p>
            <h2 className="font-display text-3xl font-bold leading-snug text-primary">
              오늘 사지 않은 방문자와도 다음&nbsp;연락을 이어 갑니다
            </h2>
            <p className="mt-5 leading-relaxed text-ink-sub">
              광고 클릭 한 번에 구매만 기대하면, 아직 결정하지 않은 방문자와의 관계가 거기서 끝납니다.
              {siteConfig.company.name}는 관심 고객의 연락처를 동의와 함께 확보하고,
              구매 준비가 될 때까지 도움이 되는 정보를 전하며 관계를 자산으로 쌓습니다.
            </p>
            <p className="mt-4 leading-relaxed text-ink-sub">
              성과는 업종과 사업 구조에 맞춰 정한 지표로 확인합니다. 결과를 미리 약속하지 않고, 측정해서 보여 드립니다.
            </p>
          </div>
          <ImageSlot ratio="4/5" label="고객 여정 도식" />
        </div>
      </section>

      {/* 고객 여정 5단계 */}
      <section className="container-page py-16">
        <SectionHeading eyebrow="고객 여정" title="유입에서 재구매까지, 한 흐름으로" />
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {journey.map((j, i) => (
            <li
              key={j.step}
              className={`rounded-card border bg-card p-5 ${i === journey.length - 1 ? "border-accent" : "border-line"}`}
            >
              <span className={`text-sm font-bold ${i === journey.length - 1 ? "text-accent" : "text-primary"}`}>{j.step}</span>
              <h3 className="mt-2 font-display text-lg font-bold text-ink">{j.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-sub">{j.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 최신 글 */}
      <section className="container-page py-16">
        <SectionHeading eyebrow="인사이트" title="최신 글" href="/blog" cta="글 전체" />
        {posts.length === 0 ? (
          <p className="text-sm text-ink-muted">아직 발행된 글이 없습니다.</p>
        ) : (
          <div className="grid gap-8 sm:grid-cols-3">
            {posts.map((p) => (
              <PostCard key={p.slug} post={p} />
            ))}
          </div>
        )}
      </section>

      {/* 최신 리포트 */}
      <section className="container-page py-16">
        <SectionHeading eyebrow="데이터" title="리포트" href="/reports" cta="리포트 전체" />
        {reports.length === 0 ? (
          <p className="text-sm text-ink-muted">아직 공개된 리포트가 없습니다.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            {reports.map((r) => (
              <ReportCard key={r.slug} report={r} />
            ))}
          </div>
        )}
      </section>

      {/* 뉴스레터 구독 (실습 슬롯 — site.config.ts newsletter.enabled) */}
      <NewsletterSection />
    </>
  );
}
