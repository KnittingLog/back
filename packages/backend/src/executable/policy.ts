/**
 * 정책 문서 등록 도구.
 *
 *   pnpm policy list                       현재 DB의 정책 문서 목록
 *   pnpm policy publish <파일>...          docs/policies/*.md 를 등록 (미리보기)
 *   pnpm policy publish <파일>... --yes    실제로 등록
 *   --draft                                {{자리표시자}}가 남은 초안도 등록 (테스트 DB 전용)
 *
 * 등록한 문서는 고칠 수 없다(동의 기록이 그 내용을 가리킨다). 문안을 바꾸려면 version과
 * effective_at을 새로 정한 파일로 다시 등록한다.
 */
import fs from "node:fs";

import { MyGlobal } from "../MyGlobal";
import { PolicyDocumentFile } from "../providers/policies/PolicyDocumentFile";

/** 정책 문서 등록 작업의 고정 감사 주체 */
const PRINCIPAL_ID = "00000000-0000-4000-8000-000000000102";
const PRINCIPAL_CODE = "policy_publisher";

async function list(): Promise<void> {
  const rows = await MyGlobal.prisma.policy_documents.findMany({
    where: { deleted_at: null },
    orderBy: [{ code: "asc" }, { effective_at: "asc" }],
    include: { _count: { select: { consents: true } } },
  });
  if (!rows.length) {
    console.log("등록된 정책 문서가 없습니다. (이 상태에서는 서버가 동의 없이 가입을 받습니다)");
    return;
  }
  const now = new Date();
  for (const r of rows)
    console.log(
      [
        r.code.padEnd(10),
        r.version.padEnd(12),
        r.effective_at.toISOString(),
        r.effective_at <= now ? "효력 있음" : "예정    ",
        r.requires_reconsent ? "재동의 필요" : "재동의 없음",
        `동의 ${r._count.consents}명`,
        r.title,
      ].join("  "),
    );
}

async function publish(files: string[], yes: boolean, draft: boolean): Promise<void> {
  if (!files.length) throw new Error("등록할 파일을 지정하세요. 예: pnpm policy publish ../../docs/policies/terms.md");
  const docs = files.map((file) => {
    const parsed = PolicyDocumentFile.parse(fs.readFileSync(file, "utf8"));
    if (parsed.placeholders.length && !draft)
      throw new Error(
        `${file}: 채우지 않은 자리표시자가 있습니다: ${parsed.placeholders.join(", ")}\n` +
          "실제 문안을 채운 뒤 등록하세요. 테스트 DB라면 --draft를 붙이세요.",
      );
    return { file, ...parsed };
  });

  const prisma = MyGlobal.prisma;
  for (const d of docs) {
    const same = await prisma.policy_documents.findFirst({ where: { code: d.code, version: d.version } });
    if (same) {
      if (same.body === d.body && same.title === d.title && same.effective_at.getTime() === d.effective_at.getTime())
        console.log(`= ${d.code} ${d.version}: 이미 같은 내용으로 등록돼 있어 건너뜁니다.`);
      else
        throw new Error(
          `${d.file}: ${d.code} ${d.version}이(가) 다른 내용으로 이미 등록돼 있습니다. ` +
            "등록한 문서는 고칠 수 없으니 version과 effective_at을 새로 정하세요.",
        );
      continue;
    }
    const clash = await prisma.policy_documents.findFirst({ where: { code: d.code, effective_at: d.effective_at } });
    if (clash) throw new Error(`${d.file}: ${d.code}에 같은 effective_at(${d.effective_at.toISOString()})인 버전 ${clash.version}이 있습니다.`);

    const when = d.effective_at <= new Date() ? "바로 효력" : `${d.effective_at.toISOString()}부터 효력`;
    console.log(
      `${yes ? "+" : "?"} ${d.code} ${d.version} "${d.title}" (${when}, ${d.requires_reconsent ? "재동의 필요" : "재동의 없음"}, ${d.body.length}자)` +
        (d.placeholders.length ? ` [초안: 자리표시자 ${d.placeholders.length}개]` : ""),
    );
    if (!yes) continue;
    await prisma.$transaction(async (tx) => {
      await tx.system_principals.upsert({
        where: { id: PRINCIPAL_ID },
        create: { id: PRINCIPAL_ID, code: PRINCIPAL_CODE, created_by: PRINCIPAL_ID, updated_by: PRINCIPAL_ID },
        update: {},
      });
      await tx.policy_documents.create({
        data: {
          code: d.code,
          version: d.version,
          title: d.title,
          body: d.body,
          language: "ko",
          effective_at: d.effective_at,
          requires_reconsent: d.requires_reconsent,
          created_by: PRINCIPAL_ID,
          updated_by: PRINCIPAL_ID,
        },
      });
    });
  }
  if (!yes) console.log("\n미리보기입니다. 실제로 등록하려면 --yes를 붙이세요.");
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  const flags = new Set(rest.filter((a) => a.startsWith("--")));
  const files = rest.filter((a) => !a.startsWith("--"));
  try {
    if (command === "list") await list();
    else if (command === "publish") await publish(files, flags.has("--yes"), flags.has("--draft"));
    else {
      console.log("사용법: pnpm policy list | pnpm policy publish <파일>... [--yes] [--draft]");
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  } finally {
    await MyGlobal.prisma.$disconnect();
  }
}

void main();
