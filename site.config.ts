/**
 * 회사 정체성 단일 진실원천.
 * 6.1 실습: 헤르메스에게 이 파일을 여러분 회사로 바꿔 달라고 요청하는 것부터 시작합니다.
 * 색·글꼴은 이 파일이 아니라 DESIGN.md + src/styles/tokens.css 담당입니다 (6.5).
 */
export interface SiteConfig {
  company: { name: string; tagline: string; description: string };
  links: Record<string, string>;
  cta: { enabled: boolean; label: string; href: string };
  /** 홈 히어로 배경. video 가 있으면 영상, 없으면(null) poster 이미지로 렌더됩니다. */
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

export const siteConfig: SiteConfig = {
  company: {
    name: "TEFCAS",
    // 슬로건은 가안입니다(company/05-네이밍-브랜드보이스 6장 1번 후보 A). 대표 확정 후 교체합니다.
    tagline: "광고 유입을 고객 관계로",
    description:
      "TEFCAS는 퍼포먼스CRM으로 광고 유입을 잠재고객 확보, 고객 육성, 구매와 재구매로 연결합니다. 업종과 사업 구조에 맞는 지표로 결과를 확인합니다.",
  },
  links: {
    github: "https://github.com/dandacompany",
  },
  cta: {
    // 6.3 「Bluekiwi 하네스 도구 소개 (SNS발행)」에서 구현·활성화하는 확장 슬롯
    enabled: false,
    label: "",
    href: "",
  },
  hero: {
    // 6.5 「모션그래픽 생성 — 히어로 모션」 실습 슬롯.
    // 모션그래픽을 만들어 public/hero.mp4 로 저장한 뒤, 아래 video 를 "/hero.mp4" 로만 바꾸면
    // 홈 배경이 영상으로 바뀝니다 (HeroMedia.tsx 컴포넌트는 손대지 않습니다).
    // null 로 두면 poster 이미지로 완전히 동작합니다.
    video: null,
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
