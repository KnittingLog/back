// 마이그레이션이 스키마와 설계 제약을 빠짐없이 담고 있는지 검사합니다.
//
// 빈 DB 두 개를 만들어
//   A: prisma/migrations를 차례로 적용 (운영 DB가 거치는 경로)
//   B: 현재 prisma/schema에서 만든 SQL + prisma/design-constraints.sql (설계 기준)
// 의 구조(pg_dump --schema-only)를 비교합니다. 다르면 마이그레이션 파일이 빠졌거나 틀린 것입니다.
//
// 필요한 것: POSTGRES_URL (DB를 만들고 지울 수 있는 계정), pg_dump·psql
// 검사용 DB 두 개는 끝나면 지웁니다. 실제 데이터가 있는 DB에는 손대지 않습니다.
const assert = require("node:assert/strict");
const cp = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const cli = require.resolve("prisma/build/index.js", { paths: [root] });
const base = new URL(process.env.POSTGRES_URL ?? "");
assert(base.protocol.startsWith("postgres"), "POSTGRES_URL이 필요합니다");
const suffix = `${process.pid}_${Date.now()}`;
const names = { migrated: `kl_check_migrated_${suffix}`, designed: `kl_check_designed_${suffix}` };
const urlOf = (db) => Object.assign(new URL(base), { pathname: `/${db}`, search: "" }).toString();
const admin = urlOf("postgres");
const sh = (cmd, args, options = {}) => cp.execFileSync(cmd, args, { encoding: "utf8", stdio: ["pipe", "pipe", "inherit"], cwd: root, ...options });
const psql = (url, input) => sh("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", url], { input });
// 새 칸은 ALTER TABLE ADD COLUMN으로 표 끝에 붙으므로 칸 순서는 비교하지 않습니다 (줄 단위로 정렬해 비교).
const dump = (url) => sh("pg_dump", ["--schema-only", "--no-owner", "--no-privileges", "--exclude-table=public._prisma_migrations", url])
  .split("\n").filter((line) => !/^(--|SET |SELECT pg_catalog|\\(un)?restrict )/.test(line) && line.trim() !== "")
  .map((line) => line.replace(/,\s*$/, "")).sort().join("\n");

try {
  for (const db of Object.values(names)) psql(admin, `CREATE DATABASE "${db}";`);
  sh(process.execPath, [cli, "migrate", "deploy"], { env: { ...process.env, POSTGRES_URL: urlOf(names.migrated) } });
  const designed = sh(process.execPath, [cli, "migrate", "diff", "--from-empty", "--to-schema", "prisma/schema", "--script"]);
  psql(urlOf(names.designed), `${designed}\n${fs.readFileSync(path.join(root, "prisma/design-constraints.sql"), "utf8")}`);
  const [a, b] = [dump(urlOf(names.migrated)), dump(urlOf(names.designed))];
  if (a !== b) {
    const [la, lb] = [a.split("\n"), b.split("\n")];
    const onlyA = la.filter((line) => !lb.includes(line)), onlyB = lb.filter((line) => !la.includes(line));
    console.error("FAIL 마이그레이션 결과가 스키마·설계 제약과 다릅니다.");
    if (onlyB.length) console.error("스키마에는 있고 마이그레이션에는 없는 줄:\n  " + onlyB.slice(0, 40).join("\n  "));
    if (onlyA.length) console.error("마이그레이션에만 있는 줄:\n  " + onlyA.slice(0, 40).join("\n  "));
    console.error("\n스키마를 바꿨다면 `pnpm db:new <이름>`으로 마이그레이션을 만들고, CHECK·부분 고유 인덱스를 바꿨다면 그 SQL도 넣으세요. (docs/database-migrations.md)");
    process.exitCode = 1;
  } else console.log("PASS 마이그레이션이 스키마와 설계 제약을 모두 담고 있습니다");
} finally {
  for (const db of Object.values(names)) {
    try { psql(admin, `DROP DATABASE IF EXISTS "${db}" WITH (FORCE);`); } catch { /* 지우기 실패는 결과에 영향 없음 */ }
  }
}
