// 스키마 변경분으로 새 마이그레이션 파일을 만듭니다. (pnpm db:new <이름>)
//
// prisma migrate dev --create-only로 파일만 만들고 DB에는 적용하지 않습니다.
// Prisma는 accounts·projects 같은 별도 스키마의 enum 기본값을 매번 바뀐 것으로 잘못 보고
// `ALTER COLUMN "status" SET DEFAULT '...'`를 넣습니다. DB에 이미 같은 기본값이 있으면 그 줄을 지웁니다.
const cp = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(root, ".env"), quiet: true });
const name = process.argv[2];
if (!name || !/^[a-z0-9_]+$/.test(name)) {
  console.error("사용법: pnpm db:new <이름>   (영문 소문자·숫자·밑줄, 예: add_record_tags)");
  process.exit(1);
}
const dir = path.join(root, "prisma/migrations");
const before = new Set(fs.readdirSync(dir));
const cli = require.resolve("prisma/build/index.js", { paths: [root] });
const result = cp.spawnSync(process.execPath, [cli, "migrate", "dev", "--create-only", "--name", name], { cwd: root, stdio: "inherit" });
if (result.status !== 0) process.exit(result.status ?? 1);
const created = fs.readdirSync(dir).filter((entry) => !before.has(entry));
if (created.length === 0) {
  console.log("스키마에 바뀐 점이 없어 마이그레이션을 만들지 않았습니다.");
  process.exit(0);
}

const { Client } = require(require.resolve("pg", { paths: [require.resolve("@prisma/adapter-pg", { paths: [root] })] }));
(async () => {
  const url = new URL(process.env.POSTGRES_URL);
  url.search = "";
  const client = new Client({ connectionString: url.toString() });
  await client.connect();
  try {
    for (const folder of created) {
      const file = path.join(dir, folder, "migration.sql");
      const blocks = fs.readFileSync(file, "utf8").split(/\n{2,}/);
      const kept = [];
      for (const block of blocks) {
        const head = /^(-- AlterTable\n)?ALTER TABLE "([^"]+)"\."([^"]+)" ([\s\S]*);\s*$/.exec(block.trim());
        if (!head) { kept.push(block); continue; }
        const [, , schema, table, body] = head;
        const clauses = body.split(/,\n/);
        const rest = [];
        for (const clause of clauses) {
          const def = /^\s*ALTER COLUMN "([^"]+)" SET DEFAULT '([^']*)'\s*$/.exec(clause);
          if (def) {
            const { rows } = await client.query(
              "SELECT column_default FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 AND column_name = $3",
              [schema, table, def[1]]);
            if (rows[0]?.column_default?.startsWith(`'${def[2]}'::`)) continue; // 이미 같은 기본값
          }
          rest.push(clause.trim());
        }
        if (rest.length) kept.push(`-- AlterTable\nALTER TABLE "${schema}"."${table}" ${rest.join(",\n")};`);
      }
      const sql = kept.join("\n\n").trim();
      if (!sql || /^(--[^\n]*\n?)*$/.test(sql)) {
        fs.rmSync(path.join(dir, folder), { recursive: true });
        console.log("스키마에 바뀐 점이 없어 마이그레이션을 만들지 않았습니다.");
      } else {
        fs.writeFileSync(file, `${sql}\n`);
        console.log(`\n만든 파일: prisma/migrations/${folder}/migration.sql`);
        console.log("내용을 확인하고, CHECK·부분 고유 인덱스를 바꿨다면 그 SQL을 이 파일과 prisma/design-constraints.sql에 함께 넣으세요.");
        console.log("적용: pnpm db:migrate   검사: pnpm check:migrations");
      }
    }
  } finally {
    await client.end();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
