import type { Metadata } from "next";
import { siteConfig } from "@config";
import SectionHeading from "@/components/SectionHeading";
import ImageSlot from "@/components/ImageSlot";

export const metadata: Metadata = { title: "회사소개" };

// 도입 순서 — 「퍼포먼스CRM - 온사이트에서 퍼널로 확장하는 도입 순서」 노트 기준.
// 기간은 소개서가 제시한 예상 일정이며 보장값이 아닙니다.
const steps = [
  {
    label: "1단계",
    title: "온사이트 접점 확보",
    body: "광고 랜딩페이지에 연락처를 받을 장치와 다시 돌아올 길을 먼저 만듭니다. 소개서는 평균 1~4주 안에 변화가 보이기 시작한다고 제시합니다.",
  },
  {
    label: "2단계",
    title: "구매 여정 설계",
    body: "확보한 고객에게 보낼 육성 메시지와 구매·재구매 흐름을 설계합니다. 소개서는 평균 1~3개월 뒤 안정적인 성과를 체감한다고 제시합니다.",
  },
  {
    label: "측정",
    title: "지표로 확인",
    body: "업종마다 목표 행동이 다릅니다. 무엇을 전환으로 볼지 먼저 합의하고, 그 지표로 결과와 해석의 한계를 함께 보고합니다.",
  },
];

// 일하는 원칙 — company/05 브랜드 보이스 원칙(초안 v0.1)
const principles = [
  { name: "먼저 돕고, 그다음 제안합니다", body: "판매 요청보다 고객이 겪는 문제와 바로 쓸 수 있는 정보를 먼저 드립니다." },
  { name: "쉽고 구체적으로 말합니다", body: "무엇을, 어디에서, 어떻게 하는지 씁니다. 처음 듣는 용어는 풀어서 설명합니다." },
  { name: "근거를 보여 드립니다", body: "수치는 출처·기간·조건과 함께 씁니다. 측정한 결과와 계산 예시를 구분합니다." },
  { name: "관계의 흐름으로 봅니다", body: "오늘 사지 않은 방문자도 놓친 고객이 아니라 관계를 이어 갈 고객으로 봅니다." },
  { name: "재촉하지 않습니다", body: "사실이 아닌 마감으로 몰아붙이지 않고, 동의·조건·거절할 선택을 분명히 보여 드립니다." },
];

export default function AboutPage() {
  return (
    <div className="pb-16">
      {/* 슬로건 */}
      <section className="container-page py-24">
        <p className="eyebrow mb-4">{siteConfig.company.name}</p>
        <h1 className="max-w-3xl font-display text-4xl font-bold leading-tight text-primary sm:text-[44px]">
          {siteConfig.company.tagline}
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-sub">
          {siteConfig.company.description}
        </p>
      </section>

      {/* 도입 순서 */}
      <section className="container-page py-16">
        <SectionHeading eyebrow="도입 순서" title="온사이트에서 시작해 퍼널로 넓힙니다" />
        <div className="grid gap-8 md:grid-cols-2">
          <ol className="space-y-8">
            {steps.map((s) => (
              <li key={s.label} className="flex gap-6 border-t border-line pt-6">
                <span className="w-14 shrink-0 font-display text-lg font-bold text-primary">{s.label}</span>
                <div>
                  <h3 className="font-display text-lg font-bold text-ink">{s.title}</h3>
                  <p className="mt-1 text-ink-sub">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <ImageSlot ratio="4/5" label="고객 여정 도식" className="hidden md:flex" />
        </div>
      </section>

      {/* 일하는 원칙 */}
      <section className="container-page py-16">
        <SectionHeading eyebrow="원칙" title="이렇게 일합니다" />
        <div className="grid gap-6 sm:grid-cols-2">
          {principles.map((v) => (
            <div key={v.name} className="rounded-card border border-line bg-card p-6">
              <h3 className="font-display text-lg font-bold text-primary">{v.name}</h3>
              <p className="mt-2 text-ink-sub">{v.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
