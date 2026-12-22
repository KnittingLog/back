# DB 마이그레이션

DB 구조(테이블·칸·제약)는 `packages/backend/prisma/migrations/`의 마이그레이션 파일로 관리합니다. 파일마다 "직전 구조에서 바뀐 점"만 담기고, DB에는 어디까지 적용했는지가 `public._prisma_migrations` 표에 남습니다. 그래서 구조가 바뀌어도 **데이터를 지우지 않고** 새 파일만 적용하면 됩니다.

| 파일 | 역할 |
|---|---|
| `prisma/schema/main.prisma` | 테이블·칸 정의의 기준 |
| `prisma/design-constraints.sql` | CHECK·부분 고유 인덱스의 현재 기준 (Prisma 스키마로 표현할 수 없는 것) |
| `prisma/migrations/<시각>_<이름>/migration.sql` | 실제로 DB에 적용하는 SQL. 한 번 올린 파일은 고치지 않습니다 |

모든 명령은 `packages/backend`에서 실행합니다. 접속 정보는 `.env`의 `POSTGRES_URL`을 씁니다.

## 코드를 받은 뒤 (모두)

```bash
pnpm db:migrate
```

아직 적용하지 않은 마이그레이션만 차례로 적용합니다. 이미 최신이면 아무것도 하지 않습니다. 운영 서버도 배포할 때 이 명령을 씁니다.

- `pnpm db:status`: 적용 상태 확인
- **처음 한 번**: 마이그레이션 도입 전에 만든 로컬 DB는 적용 기록이 없어 `db:migrate`가 거부합니다(P3005). `pnpm schema <관리자 계정> <비밀번호>`로 한 번 다시 만드세요. 로컬 DB 데이터가 모두 지워집니다. 그 뒤로는 `db:migrate`만 쓰면 됩니다.

## 스키마를 바꿀 때 (개발자)

1. `prisma/schema/main.prisma`를 고칩니다.
2. 변경분 파일을 만듭니다. DB에는 아직 적용하지 않습니다.
   ```bash
   pnpm db:new add_record_tags
   ```
3. 만든 `migration.sql`을 읽어 봅니다.
   - 칸 이름을 바꾸면 Prisma는 "지우고 새로 만들기"로 씁니다. 데이터를 살리려면 `ALTER TABLE ... RENAME COLUMN`으로 고치세요.
   - 필수(NOT NULL) 칸을 기존 표에 추가하면 기존 행에 넣을 기본값이나 채우는 SQL이 필요합니다.
   - CHECK·부분 고유 인덱스를 바꿨다면 그 SQL을 이 파일에 직접 넣고, `prisma/design-constraints.sql`도 같은 결과가 되도록 고칩니다.
4. 적용하고 검사합니다.
   ```bash
   pnpm db:migrate
   pnpm check:migrations
   ```
5. 스키마, 마이그레이션 폴더, `design-constraints.sql`을 함께 커밋합니다.

`db:new`는 Prisma가 별도 스키마의 enum 기본값을 매번 바뀐 것으로 잘못 보고 넣는 `ALTER COLUMN "status" SET DEFAULT` 줄을, DB에 이미 같은 기본값이 있으면 지웁니다. 바뀐 점이 없으면 파일을 만들지 않습니다. 비교용 임시 DB(shadow DB)를 만들기 때문에 `.env`의 계정에 DB 생성 권한(CREATEDB)이 필요합니다.

## 검사 (`pnpm check:migrations`)

빈 DB 두 개를 만들어 하나는 마이그레이션을 차례로 적용하고, 하나는 현재 스키마와 `design-constraints.sql`로 만든 뒤 구조를 비교합니다. 다르면 실패하고 다른 줄을 보여 줍니다. 끝나면 두 DB를 지웁니다. `psql`·`pg_dump`가 필요하며, GitHub Actions의 `Migrations` 작업이 PR마다 이 검사를 실행합니다.

## 테스트 DB

`pnpm test`의 DB 초기화(`MySetupWizard.schema`)와 `test:integration:isolated`도 같은 마이그레이션을 적용합니다. 운영 DB와 테스트 DB가 같은 경로로 만들어집니다.

## 운영에서 주의할 것

- 배포 순서: 백업 → `pnpm db:migrate` → 새 서버 시작. 칸을 지우는 마이그레이션은 그 칸을 더 이상 읽지 않는 서버를 먼저 배포한 뒤 적용하는 편이 안전합니다.
- 실패하면 `_prisma_migrations`에 실패로 기록되고 다음 적용이 멈춥니다. 원인을 고친 뒤 `pnpm exec prisma migrate resolve --rolled-back <이름>` 또는 `--applied <이름>`으로 정리합니다.
- `prisma migrate reset`과 `pnpm schema`는 DB를 비웁니다. 운영 DB에서 쓰지 않습니다.
