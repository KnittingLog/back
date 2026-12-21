import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { ReportNotifier } from "../../src/providers/reports/ReportNotifier";

const report: ReportNotifier.Report = {
  id: "11111111-1111-4111-8111-111111111111",
  reason_code: "abuse",
  detail: "댓글로 계속 욕을 해요",
  blocked: true,
  created_at: new Date("2026-12-21T09:00:00.000Z"),
  reporter: { id: "22222222-2222-4222-8222-222222222222", handle: "reporter_a", nickname: "신고자" },
  target: { id: "33333333-3333-4333-8333-333333333333", handle: "target_b", nickname: "대상", biography: "소개 글" },
};

async function main(): Promise<void> {
  // 받는 주소가 없으면 데모 주소로 보낸다
  const demo = ReportNotifier.compose(report, {});
  assert.deepEqual(demo.to, [ReportNotifier.DEMO_RECIPIENT]);
  assert.ok(demo.subject.includes("욕설") && demo.subject.includes("@target_b"));
  for (const expected of [report.id, "댓글로 계속 욕을 해요", "@reporter_a", "@target_b", "소개 글", "함께 차단함: 예", "2026-12-21T09:00:00.000Z"])
    assert.ok(demo.text.includes(expected), expected);

  // 쉼표로 여러 주소, 보내는 주소 지정
  const configured = ReportNotifier.compose(report, { KNITTINGLOG_REPORT_MAIL_TO: " a@example.com, b@example.com ,", KNITTINGLOG_MAIL_FROM: "ops@example.com" });
  assert.deepEqual(configured.to, ["a@example.com", "b@example.com"]);
  assert.equal(configured.from, "ops@example.com");

  // 기본 전송은 outbox: 실제로 보내지 않고 .eml 파일로 저장한다
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "report-outbox-"));
  try {
    const file = await ReportNotifier.notify(report, { KNITTINGLOG_MAIL_OUTBOX_DIR: dir });
    assert.ok(file && file.startsWith(dir) && file.endsWith(".eml"));
    const saved = await fs.readFile(file!, "utf8");
    assert.ok(saved.includes(`To: ${ReportNotifier.DEMO_RECIPIENT}`));
    assert.ok(saved.includes(report.id));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }

  // off면 보내지 않는다
  assert.equal(await ReportNotifier.notify(report, { KNITTINGLOG_MAIL_TRANSPORT: "off" }), undefined);

  // 전송이 실패하거나 설정이 틀려도 던지지 않는다 (신고는 이미 저장됐다)
  const quiet = console.error;
  console.error = () => {};
  try {
    assert.equal(await ReportNotifier.notify(report, {}, async () => { throw new Error("smtp down"); }), undefined);
    assert.equal(await ReportNotifier.notify(report, { KNITTINGLOG_MAIL_TRANSPORT: "smtp" }), undefined);
    assert.equal(await ReportNotifier.notify(report, { KNITTINGLOG_MAIL_TRANSPORT: "pigeon" }), undefined);
  } finally {
    console.error = quiet;
  }

  console.log("PASS report notifier: demo recipient, mail content, outbox file, off switch and fail-safe delivery");
}
main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
