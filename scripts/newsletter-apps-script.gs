/**
 * TEFCAS 콘텐츠 사이트 — 뉴스레터 구독 수신 웹앱 (구글 Apps Script 완성 예시)
 *
 * 사이트 POST /api/newsletter 가 이 웹앱으로 보내는 JSON:
 *   { secret, key, email, source, consentVersion, consentedAt }
 * 응답 (Apps Script 는 HTTP 상태 코드를 정할 수 없어 항상 200, 결과는 본문으로 판정):
 *   { ok: true, duplicate: false }   새 행 추가
 *   { ok: true, duplicate: true }    이미 있는 이메일 — 행을 추가하지 않음
 *   { ok: false, error: "..." }      거부 (unauthorized | bad_request | busy)
 *
 * 설정: 프로젝트 설정 → 스크립트 속성에 NEWSLETTER_SECRET 추가
 *       (사이트의 NEWSLETTER_WEBHOOK_SECRET 과 같은 값)
 * 배포: 배포 → 새 배포 → 웹 앱, 실행 사용자 "나", 액세스 권한 "모든 사용자"
 */
var SHEET_NAME = "subscribers";
var HEADER = ["consented_at", "email", "source", "consent_version", "received_at"];

function doPost(e) {
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: "bad_request" });
  }

  var secret = PropertiesService.getScriptProperties().getProperty("NEWSLETTER_SECRET");
  if (!secret || !data || data.secret !== secret) return json_({ ok: false, error: "unauthorized" });

  var email = String(data.email || "").trim().toLowerCase();
  if (email.indexOf("@") < 1) return json_({ ok: false, error: "bad_request" });

  // 동시에 같은 이메일이 들어와도 한 행만 남도록 잠금 안에서 검사·추가합니다.
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return json_({ ok: false, error: "busy" });
  try {
    var sheet = getSheet_();
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      var emails = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
      for (var i = 0; i < emails.length; i++) {
        if (String(emails[i][0]).trim().toLowerCase() === email) return json_({ ok: true, duplicate: true });
      }
    }
    sheet.appendRow([text_(data.consentedAt), text_(email), text_(data.source), text_(data.consentVersion), new Date()]);
    return json_({ ok: true, duplicate: false });
  } finally {
    lock.releaseLock();
  }
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  // 탭을 미리 빈 상태로 만들어 둔 경우에도 헤더를 넣습니다 (중복 검사는 2행부터).
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADER);
  return sheet;
}

/** 수식 주입 방지 — = + - @ 로 시작하는 값은 앞에 ' 를 붙여 문자열로 저장합니다 */
function text_(value) {
  var s = String(value == null ? "" : value);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
