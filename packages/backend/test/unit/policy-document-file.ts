import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { PolicyDocumentFile } from "../../src/providers/policies/PolicyDocumentFile";

// 정책 문서 파일 머리말 읽기와 초안(자리표시자) 감지를 검증합니다.
function main(): void {
  const ok = PolicyDocumentFile.parse(
    "---\ncode: terms\nversion: 1.0\ntitle: 이용약관\neffective_at: 2027-01-01T00:00:00+09:00\nrequires_reconsent: false\n---\n\n본문 {{운영자 이름}} 과 {{운영자 이름}}\n",
  );
  assert.equal(ok.code, "terms");
  assert.equal(ok.version, "1.0");
  assert.equal(ok.effective_at.toISOString(), "2026-12-31T15:00:00.000Z");
  assert.equal(ok.requires_reconsent, false);
  assert.equal(ok.body, "본문 {{운영자 이름}} 과 {{운영자 이름}}");
  assert.deepEqual(ok.placeholders, ["{{운영자 이름}}"]);

  const head = (lines: string) => `---\n${lines}\n---\n본문`;
  const base = "code: terms\nversion: 1\ntitle: t\n";
  // 기본값: 재동의 필요, CRLF 줄바꿈 허용
  assert.equal(PolicyDocumentFile.parse(head(base + "effective_at: 2027-01-01T00:00:00Z").replace(/\n/g, "\r\n")).requires_reconsent, true);
  const bad: [string, RegExp][] = [
    ["본문만", /머리말/],
    [head(base + "effective_at: 2027-01-01"), /시간대/],
    [head(base + "effective_at: 2027-01-01T00:00:00"), /시간대/],
    [head("code: Terms\nversion: 1\ntitle: t\neffective_at: 2027-01-01T00:00:00Z"), /code/],
    [head("version: 1\ntitle: t\neffective_at: 2027-01-01T00:00:00Z"), /code가 없/],
    [head(base + "effective_at: 2027-01-01T00:00:00Z\nlanguage: en"), /알 수 없는/],
    [head(base + "effective_at: 2027-01-01T00:00:00Z\nrequires_reconsent: yes"), /true 또는 false/],
    ["---\n" + base + "effective_at: 2027-01-01T00:00:00Z\n---\n   ", /본문이 비어/],
  ];
  for (const [text, message] of bad) assert.throws(() => PolicyDocumentFile.parse(text), message);

  // 저장소의 실제 문서 파일도 읽혀야 한다 (초안이면 자리표시자가 남아 있다)
  const dir = path.resolve(__dirname, "../../../../docs/policies");
  const codes = ["terms", "privacy", "community"].map((name) => PolicyDocumentFile.parse(fs.readFileSync(path.join(dir, `${name}.md`), "utf8")).code);
  assert.deepEqual(codes, ["terms", "privacy", "community"]);

  console.log("PASS policy document file parsing and draft placeholder detection");
}

try {
  main();
} catch (error) {
  console.error("FAIL policy document file parsing and draft placeholder detection");
  console.error(error);
  process.exitCode = 1;
}
