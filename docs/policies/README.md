# 정책 문서

가입할 때 동의받는 문서의 원본입니다. 서버는 `accounts.policy_documents`에 등록된 문서를 앱에 보여 주고 동의를 받습니다.

| 파일 | code | 동의 |
|---|---|---|
| `terms.md` | `terms` | 가입할 때 필수 |
| `privacy.md` | `privacy` | 가입할 때 필수 |
| `community.md` | `community` | 가입할 때 함께 동의 (재동의는 받지 않음) |

> ⚠️ 지금 문서는 **초안**입니다. `{{…}}` 자리표시자(운영자 정보, 문의처, 위탁 업체, 시행일)를 채우고 법률 검토를 받은 뒤 등록하세요. 자리표시자가 남아 있으면 등록 도구가 거부합니다.

## 머리말

```
---
code: terms                               # 문서 종류
version: 1.0                              # 같은 code 안에서 겹치지 않게
title: 이용약관
effective_at: 2027-01-01T00:00:00+09:00   # 효력 시작 (시간대 필수)
requires_reconsent: true                  # 이 버전에 기존 회원도 다시 동의해야 하는지
---
```

## 등록 (`packages/backend`에서)

```bash
pnpm policy publish ../../docs/policies/terms.md ../../docs/policies/privacy.md ../../docs/policies/community.md        # 미리보기
pnpm policy publish ../../docs/policies/terms.md ../../docs/policies/privacy.md ../../docs/policies/community.md --yes  # 등록
pnpm policy list                                                                                                      # 확인
```

- `--draft`: 자리표시자가 남은 초안도 등록합니다. **테스트 DB에서만** 쓰세요.
- 등록한 문서는 고칠 수 없습니다(동의 기록이 그 내용을 가리킵니다). 문안을 바꾸려면 `version`과 `effective_at`을 새로 정해 다시 등록합니다.
- `requires_reconsent: true`인 새 버전이 효력을 가지면, 기존 회원은 앱에서 다시 동의해야 글쓰기 등 변경 요청을 할 수 있습니다.
- 같은 파일을 다시 등록하면 건너뜁니다.
