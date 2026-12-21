# 신고 처리 운영

사용자가 다른 사용자를 신고했을 때 어떻게 처리되는지, 운영자가 무엇을 하는지 정리한 문서입니다. 정책 근거는 [요구사항 6.4절](requirements.md#64-신고)입니다.

## 처리 흐름

```
사용자: 프로필 … 메뉴 > 신고 (사유 선택, 상세 입력, 원하면 함께 차단)
   │
   ▼
서버: 신고 저장 (상태: 접수)
   │  · 사유·상세 내용·신고 당시 상대 프로필(계정 ID·닉네임·소개)을 텍스트 증거로 보존
   │  · "함께 차단"을 골랐으면 차단도 처리하고 조치 이력에 남김
   │
   ├─▶ 운영자에게 알림 메일 (저장이 끝난 뒤. 메일이 실패해도 신고는 유지)
   │
   ▼
운영자: 앱 마이페이지 > 신고 관리
   · 접수 → [검토 시작] → 검토 중 → [종결] → 종결
   · 접수 상태에서 바로 종결할 수도 있음
   · 조치할 때마다 사유를 적고, 누가 언제 무엇을 했는지 이력에 남음
   · 종결한 신고는 다시 바꿀 수 없음
```

- 신고 대상은 사용자입니다. 피드를 없애면서 게시글 신고는 없어졌습니다.
- 초기 버전은 자동 제재가 없습니다. 신고가 쌓여도 계정이 자동으로 정지되지 않습니다.
- 계정 정지나 콘텐츠 숨김 같은 제재 기능은 아직 없습니다. 지금 운영자가 할 수 있는 일은 검토 상태 관리와 처리 기록입니다. 제재가 필요하면 정책을 정한 뒤 추가해야 합니다.
- 일반 사용자는 조치 이력을 볼 수도, 고칠 수도 없습니다.

## 알림 메일

신고가 저장되면 서버가 운영자 주소로 메일을 보냅니다. 메일에는 신고 ID, 접수 시각, 사유, 상세 내용, 함께 차단 여부, 신고한 사용자와 신고된 사용자(닉네임·계정 ID·사용자 ID), 신고 당시 소개가 들어갑니다.

### 지금 (데모)

메일 계정이 아직 없어서 **실제로 보내지 않습니다**. 받는 주소는 데모 주소 `reports@knittinglog.example`이고, 메일은 서버 실행 폴더의 `mail-outbox/`에 `.eml` 파일로 저장됩니다. 메일 프로그램으로 열거나 텍스트로 읽을 수 있습니다. `.example` 도메인은 배달되지 않는 예약 도메인이라, 설정을 잘못해도 외부로 나가지 않습니다.

### 메일 계정을 만든 뒤

`packages/backend/.env`(운영에서는 운영 비밀값)에서 다음을 바꿉니다. 코드 변경은 필요 없습니다.

| 변수 | 값 |
| --- | --- |
| `KNITTINGLOG_REPORT_MAIL_TO` | 받을 주소. 쉼표로 여러 개 |
| `KNITTINGLOG_MAIL_TRANSPORT` | `smtp` |
| `KNITTINGLOG_MAIL_FROM` | 보내는 주소 (예: `뜨개로그 <no-reply@도메인>`) |
| `KNITTINGLOG_SMTP_HOST`, `KNITTINGLOG_SMTP_PORT` | 메일 서비스의 SMTP 서버와 포트 (보통 587) |
| `KNITTINGLOG_SMTP_SECURE` | 465 포트면 `true` |
| `KNITTINGLOG_SMTP_USER`, `KNITTINGLOG_SMTP_PASSWORD` | SMTP 계정. 비밀번호는 저장소에 올리지 않습니다 |

Gmail(앱 비밀번호), Amazon SES, SendGrid 등 SMTP를 지원하는 서비스면 됩니다. 알림을 끄려면 `KNITTINGLOG_MAIL_TRANSPORT=off`로 둡니다. 메일 전송이 실패하면 서버 로그에 신고 ID만 남깁니다. 신고 내용은 로그에 남기지 않습니다.

## 운영자 지정

운영자는 서버 환경변수 `KNITTINGLOG_OPERATOR_USER_IDS`에 적은 사용자입니다. 쉼표로 여러 명을 적을 수 있고, 비워 두면 아무도 운영자가 아닙니다.

1. 운영자로 쓸 계정을 앱에서 평소처럼 가입합니다.
2. 그 계정의 사용자 ID(UUID)를 DB에서 찾습니다.
   ```sql
   SELECT id FROM accounts.users WHERE login_id = '운영자_로그인_아이디' AND deleted_at IS NULL;
   ```
3. `KNITTINGLOG_OPERATOR_USER_IDS=<찾은 ID>`를 설정하고 서버를 다시 시작합니다.
4. 그 계정으로 로그인하면 마이페이지에 **신고 관리** 메뉴가 보입니다. 운영자가 아닌 사용자에게는 메뉴가 보이지 않고, 서버도 관리 API를 403으로 거부합니다.

## API

| 경로 | 설명 |
| --- | --- |
| `POST /api/v1/reports` | 신고 접수 (로그인 사용자) |
| `GET /api/v1/admin/reports/permission` | 내가 운영자인지 (`{ report_operator }`) |
| `GET /api/v1/admin/reports?status=` | 신고 목록. 최신순. `received`·`reviewing`·`closed`로 거를 수 있음 |
| `GET /api/v1/admin/reports/:id` | 신고 상세와 조치 이력 |
| `POST /api/v1/admin/reports/:id/actions` | 조치. `action_code`는 `review`(검토 시작)·`close`(종결), `reason` 필수 |
