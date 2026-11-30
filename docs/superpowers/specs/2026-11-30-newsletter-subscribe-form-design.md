# 뉴스레터 구독 폼 — 설계

작성: developer · 11월 30일(월) · 상태: 설계 승인, 구현 전
선행 문서: `.hermes/plans/2026-11-30_170219-newsletter-subscribe-form.md` (범용 웹훅 전제 계획). 이 설계가 그 계획의 웹훅 계약·범위를 대체한다.

## 1. 목적과 범위

- 목적: 강의 실습 슬롯. 수강생이 자기 구글 시트 웹훅 URL을 환경변수에 넣으면 배포에서도 구독이 동작하는 것을 보여 준다. 실제 TEFCAS 운영 구독은 범위 밖이다.
- 노출 위치: 홈(`src/app/page.tsx`) 리포트 섹션 다음 한 곳.
- 입력: 이메일 + 필수 수신 동의 체크박스(기본 체크 해제). 그 외 개인정보는 받지 않는다.
- 기본 상태: `site.config.ts`의 `newsletter.enabled: false`. `CtaSlot`과 같은 켜기 방식.
- 수신처 기준 예시: 구글 시트 + Apps Script 웹앱. 저장소에 완성 예시 코드를 둔다.
- 로컬 dev에서 웹훅이 없으면 `.data/` 파일로 저장한다(gitignore).

범위 밖(이번에 넣지 않음): 측정(GA4·GTM·dataLayer), UTM 수집, 블로그 등 다른 위치 노출, 더블 옵트인, 레이트 리밋, 새 의존성, `.env.example` 복구.

## 2. 구성 요소

| 구분 | 파일 | 책임 |
| --- | --- | --- |
| N | `src/lib/newsletter.ts` | 순수 검증. 이메일 trim·소문자 정규화, 형식 검사(254자 이하), `consent === true`만 허용, 허니팟(`website`) 판정, 동의 기록 생성 `{email, source:"home", consentVersion, consentedAt}`. `CONSENT_VERSION` 상수 보유 |
| N | `src/lib/newsletter-store.ts` | `saveLocal(sub, file?)` dev 전용 JSONL 저장(이메일 sha256 키로 중복 차단), `sendToWebhook(sub, fetchImpl?)` Apps Script 전달, `saveSubscription(sub)` 경로 선택, `NewsletterStoreError(status)` |
| N | `src/app/api/newsletter/route.ts` | 두 모듈을 연결하는 `POST` 핸들러. 구조는 `src/app/api/posts/route.ts`를 따른다 |
| N | `src/components/NewsletterForm.tsx` | 클라이언트 폼. 이메일·동의·허니팟·상태 메시지(`role="status"`), 전송 중 버튼 비활성 |
| N | `src/components/NewsletterSection.tsx` | 서버 컴포넌트 래퍼. `enabled`가 false면 `null` |
| N | `scripts/newsletter-apps-script.gs` | 시트 쪽 완성 예시. 시크릿 검사, `LockService` 잠금 안 이메일 중복 검사, 행 추가, JSON 응답 |
| N | `tests/newsletter.test.mjs`, `tests/newsletter-store.test.mjs` | `node --test` 단위 테스트 |
| M | `site.config.ts` | `newsletter: {enabled, title, description, consentText, privacyHref, successText}` 추가. 문구는 가안 |
| M | `src/app/page.tsx` | 리포트 섹션 뒤 `<NewsletterSection />` 한 줄 |
| M | `package.json` | `scripts.test`만 추가. 의존성 변경 없음 |
| M | `.gitignore` | `/.data/` |
| M | `README.md`, `AGENTS.md` | 슬롯 표 1행, 시트 연결 절차, 환경변수 2개 안내 |

환경변수(서버 전용, `NEXT_PUBLIC_` 금지):
- `NEWSLETTER_WEBHOOK_URL`: Apps Script 웹앱 `/exec` URL
- `NEWSLETTER_WEBHOOK_SECRET`: Apps Script 스크립트 속성 `NEWSLETTER_SECRET`과 같은 값

규칙: 색은 토큰 유틸리티만, 외부 폰트 금지, 의존성 추가 금지(AGENTS.md 계약).

## 3. 데이터 흐름

1. 폼 → `POST /api/newsletter` `{email, consent, website}`.
2. 검증 → 동의 기록 생성.
3. 경로 선택
   - `NODE_ENV=development` 이고 `NEWSLETTER_WEBHOOK_URL` 없음 → `saveLocal` → `.data/newsletter-subscribers.jsonl`.
   - 그 외 → `sendToWebhook`: `POST {URL}` `content-type: application/json`, 본문 `{secret, key, email, source, consentVersion, consentedAt}`, 리다이렉트 따라감(fetch 기본), 제한 8초.
4. Apps Script `doPost(e)`: `JSON.parse(e.postData.contents)` → 시크릿 불일치면 `{ok:false, error:"unauthorized"}` → 잠금(최대 10초 대기) → 이메일 열 검사 → 있으면 `{ok:true, duplicate:true}`, 없으면 `[consentedAt, email, source, consentVersion]` 행 추가 후 `{ok:true, duplicate:false}`.
5. 응답: 신규·중복 모두 `200 {status:"ok"}` (가입 여부 비노출). 화면은 같은 성공 문구.

Apps Script 제약: 요청 헤더를 읽을 수 없고 HTTP 상태 코드를 지정할 수 없다. 그래서 시크릿은 본문에, 결과는 응답 본문의 `ok`·`duplicate`로 판정한다.

## 4. 오류 처리

| 경우 | HTTP | 사용자 문구 |
| --- | --- | --- |
| 이메일 형식 오류 | 422 | 이메일 주소 형식을 확인해 주세요 |
| 동의 없음(`true` 외 모든 값) | 422 | 수신 동의가 필요합니다 |
| JSON 아닌 본문·객체 아님 | 422 | 요청 형식이 올바르지 않습니다 |
| 허니팟 채워짐 | 200 | 성공 문구 (저장 안 함) |
| 웹훅 env 없음(배포) | 503 | 구독 연동이 아직 설정되지 않았습니다 |
| Apps Script `ok:false`, 비 JSON 응답, 비 2xx, 타임아웃, 네트워크 오류 | 502 | 잠시 후 다시 시도해 주세요 |
| 그 외 | 500 | 서버 오류 |

- 로그에는 상태 코드와 원인 분류만 남기고 이메일 원문·시크릿은 남기지 않는다.
- 동시 중복·재시도는 Apps Script 잠금 + 이메일 중복 검사로 막는다. dev는 키 기준 검사로 막는다.

## 5. 테스트와 완료 기준

자동(`npm test`):
- 검증: 정규화, 동의 값(`"true"`·`"on"`·`undefined` 거부), 이메일 형식, 비객체 본문, 허니팟.
- 저장: `saveLocal` 같은 이메일 2회 → 1줄. `sendToWebhook`(fetch 주입) → 본문 secret 포함, `{ok:true,duplicate:false|true}` 해석, `ok:false`·비 JSON·비 2xx·throw → 502, env 없음 → 503.

수동:
1. `npm test`, `npm run lint`, `npm run build` 통과.
2. `enabled: false`에서 홈에 폼 없음.
3. 로컬에서만 `enabled: true`(커밋 안 함): curl 5건(신규·중복·동의 없음·허니팟·비 JSON) 후 `.data` 1줄. 브라우저에서 문구·Tab 순서·초점 표시 확인.
4. 목 서버로 Apps Script 응답 계약 검증(시크릿 불일치·중복 포함).
5. 실제 Apps Script: 테스트 시트·테스트 주소만 사용, 302 리다이렉트 후 JSON 수신 가정 확정. 구글 계정이 필요하므로 진행 시 승인 요청.

보고 단계: 구현 완료(1~4) → 연동 확인(5) → 운영 적용(범위 밖, 기본 `enabled:false`, 배포는 별도 승인).

## 6. 미확정·연결 필요 (구현은 가안으로 진행)

- 동의·성공 문구: copywriter. 문구를 바꾸면 `CONSENT_VERSION`을 올린다.
- 동의 문구 법적 요건(수집 항목·목적·보유 기간, 광고성 정보 해당 여부): planner(필요 시 법무). 단정하지 않는다.
- 섹션 시각 검토: designer.
- 기록만: `.env.example`이 삭제 유지로 결정되어 README 시작 절차 6번(`cp .env.example .env.local`)이 깨진다. 이번 범위 밖.
