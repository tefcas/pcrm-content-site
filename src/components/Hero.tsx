import { siteConfig } from "@config";
import HeroMedia from "@/components/HeroMedia";
import CtaSlot from "@/components/CtaSlot";

export default function Hero() {
  return (
    <section className="relative flex min-h-[80vh] items-center overflow-hidden">
      <HeroMedia />
      {/* 모바일 가독성 오버레이 — 좁은 화면에서는 도식 위에 문구가 겹칩니다 */}
      <div className="absolute inset-0 -z-10 bg-canvas/85 md:hidden" />
      <div className="container-page py-24">
        <p className="eyebrow mb-4 tracking-[0.12em]">퍼포먼스CRM</p>
        <h1 className="max-w-3xl font-display text-4xl font-bold leading-tight text-primary sm:text-[44px]">
          {siteConfig.company.tagline}
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-sub">
          {siteConfig.company.description}
        </p>
        <CtaSlot className="mt-10" />
      </div>
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-xs tracking-[0.3em] text-ink-muted">
        SCROLL
      </div>
    </section>
  );
}
