import fs from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";

/**
 * 신고 접수 알림 메일.
 *
 * 신고 저장이 끝난 뒤에 보낸다. 메일 실패는 신고를 실패시키거나 되돌리지 않는다.
 * 설정은 환경변수로 한다 (docs/report-operations.md).
 *
 * - KNITTINGLOG_REPORT_MAIL_TO: 받는 주소. 쉼표로 여러 개. 없으면 데모 주소
 * - KNITTINGLOG_MAIL_TRANSPORT: outbox(기본, 보내지 않고 파일로 저장) | smtp | off
 * - KNITTINGLOG_MAIL_OUTBOX_DIR: outbox 저장 폴더. 없으면 실행 폴더의 mail-outbox
 * - KNITTINGLOG_MAIL_FROM, KNITTINGLOG_SMTP_HOST, KNITTINGLOG_SMTP_PORT,
 *   KNITTINGLOG_SMTP_SECURE, KNITTINGLOG_SMTP_USER, KNITTINGLOG_SMTP_PASSWORD: smtp일 때
 */
export namespace ReportNotifier {
  /** 실제 메일 계정을 만들기 전까지 쓰는 데모 주소. .example 도메인이라 실제로 배달되지 않는다 */
  export const DEMO_RECIPIENT = "reports@knittinglog.example";
  const DEMO_SENDER = "KnittingLog <no-reply@knittinglog.example>";

  export interface Report {
    id: string;
    reason_code: "spam" | "abuse" | "inappropriate" | "privacy" | "other";
    detail: string | null;
    blocked: boolean;
    created_at: Date;
    reporter: { id: string; handle: string | null; nickname: string | null };
    target: { id: string; handle: string | null; nickname: string | null; biography: string | null };
  }

  export interface Mail {
    from: string;
    to: string[];
    subject: string;
    text: string;
  }

  export type Transport = (mail: Mail) => Promise<string>;

  const REASONS: Record<Report["reason_code"], string> = {
    spam: "스팸·광고",
    abuse: "욕설·비하·괴롭힘",
    inappropriate: "부적절한 사진이나 내용",
    privacy: "개인정보 노출",
    other: "기타",
  };

  const person = (p: { id: string; handle: string | null; nickname: string | null }): string =>
    `${p.nickname ?? "(닉네임 없음)"} @${p.handle ?? "(계정 ID 없음)"} (${p.id})`;

  /** 메일 내용. 운영자가 메일만 보고도 무엇을 확인할지 알 수 있게 쓴다 */
  export function compose(report: Report, environment: NodeJS.ProcessEnv = process.env): Mail {
    const to = (environment.KNITTINGLOG_REPORT_MAIL_TO ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
    const text = [
      "뜨개로그에 새 신고가 접수됐습니다.",
      "",
      `신고 ID: ${report.id}`,
      `접수 시각: ${report.created_at.toISOString()}`,
      `사유: ${REASONS[report.reason_code]} (${report.reason_code})`,
      `상세 내용: ${report.detail?.trim() || "(없음)"}`,
      `신고자가 함께 차단함: ${report.blocked ? "예" : "아니요"}`,
      "",
      `신고한 사용자: ${person(report.reporter)}`,
      `신고된 사용자: ${person(report.target)}`,
      `신고 당시 소개: ${report.target.biography?.trim() || "(없음)"}`,
      "",
      "처리 방법: 앱 마이페이지 > 신고 관리에서 이 신고를 열어 검토를 시작하고, 확인이 끝나면 사유를 적어 종결하세요.",
    ].join("\n");
    return {
      from: environment.KNITTINGLOG_MAIL_FROM?.trim() || DEMO_SENDER,
      to: to.length > 0 ? to : [DEMO_RECIPIENT],
      subject: `[뜨개로그 신고] ${REASONS[report.reason_code]} - @${report.target.handle ?? report.target.id}`,
      text,
    };
  }

  /** 보내지 않고 .eml 파일로 저장한다 (데모·로컬 확인용) */
  export function outbox(directory: string): Transport {
    return async (mail) => {
      await fs.mkdir(directory, { recursive: true });
      const file = path.join(directory, `${new Date().toISOString().replace(/[:.]/g, "-")}-report.eml`);
      const header = [
        `From: ${mail.from}`,
        `To: ${mail.to.join(", ")}`,
        `Subject: ${mail.subject}`,
        "Content-Type: text/plain; charset=utf-8",
      ].join("\n");
      await fs.writeFile(file, `${header}\n\n${mail.text}\n`, "utf8");
      return file;
    };
  }

  export function smtp(environment: NodeJS.ProcessEnv): Transport {
    const host = environment.KNITTINGLOG_SMTP_HOST?.trim();
    if (!host) throw new Error("KNITTINGLOG_SMTP_HOST is required for the smtp mail transport");
    const port = Number(environment.KNITTINGLOG_SMTP_PORT ?? "587");
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: environment.KNITTINGLOG_SMTP_SECURE === "true" || port === 465,
      auth: environment.KNITTINGLOG_SMTP_USER
        ? { user: environment.KNITTINGLOG_SMTP_USER, pass: environment.KNITTINGLOG_SMTP_PASSWORD ?? "" }
        : undefined,
    });
    return async (mail) => {
      const info = await transporter.sendMail(mail);
      return info.messageId;
    };
  }

  /** 환경변수로 고른 전송 방식. off면 undefined */
  export function transport(environment: NodeJS.ProcessEnv = process.env): Transport | undefined {
    const kind = (environment.KNITTINGLOG_MAIL_TRANSPORT ?? "outbox").trim();
    if (kind === "off") return undefined;
    if (kind === "smtp") return smtp(environment);
    if (kind === "outbox") return outbox(environment.KNITTINGLOG_MAIL_OUTBOX_DIR?.trim() || path.resolve("mail-outbox"));
    throw new Error(`Unknown KNITTINGLOG_MAIL_TRANSPORT: ${kind}`);
  }

  /**
   * 신고 알림을 보낸다. 어떤 실패도 밖으로 던지지 않는다 (신고는 이미 저장됐다).
   * 보낸 경우 전송 결과(파일 경로나 메시지 ID)를, 보내지 않았거나 실패하면 undefined를 돌려준다.
   */
  export async function notify(report: Report, environment: NodeJS.ProcessEnv = process.env, send?: Transport): Promise<string | undefined> {
    try {
      const deliver = send ?? transport(environment);
      if (!deliver) return undefined;
      return await deliver(compose(report, environment));
    } catch (error) {
      // 신고 내용(개인정보)은 로그에 남기지 않는다
      console.error(`신고 알림 메일을 보내지 못했습니다. 신고 ID: ${report.id} (${error instanceof Error ? error.name : "Error"})`);
      return undefined;
    }
  }
}
