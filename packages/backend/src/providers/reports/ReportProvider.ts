import type { Prisma, report_actions, reports } from "@prisma/sdk";
import type { tags } from "typia";
import { randomUUID } from "node:crypto";

import { AuthProvider } from "../auth/AuthProvider";
import { KnittingLogContext as K } from "../common/KnittingLogContext";
import { SocialProvider } from "../social/SocialProvider";
import { ReportNotifier } from "./ReportNotifier";

export namespace ReportProvider {
  export interface Input {
    reason_code: "spam" | "abuse" | "inappropriate" | "privacy" | "other";
    detail?: string | null;
    target_user_id: string & tags.Format<"uuid">;
    block_target?: boolean;
  }
  export interface Receipt {
    id: string;
    reporter_id: string;
    target_user_id: string;
    reason_code: Input["reason_code"];
    detail: string | null;
    status: "received" | "reviewing" | "closed";
  }
  export type Status = Receipt["status"];
  export type ActionCode = "review" | "close" | "block";
  export interface OperatorQuery {
    status?: Status;
  }
  export interface ActionInput {
    operation_id: string & tags.Format<"uuid">;
    action_code: Exclude<ActionCode, "block">;
    reason: string;
    expected_status?: Status;
  }
  export interface Action {
    id: string;
    report_id: string;
    actor_user_id: string;
    action_code: ActionCode;
    reason: string;
    result: { status: Status; blocked_id?: string };
  }
  export interface Evidence {
    schema_version: number;
    handle?: string | null;
    nickname?: string | null;
    biography?: string | null;
    source_updated_at: string;
  }
  export interface Detail extends Receipt {
    /** 신고한 사용자의 현재 계정 ID·닉네임. 탈퇴했으면 null */
    reporter: { handle: string | null; nickname: string | null } | null;
    created_at: string;
    target_snapshot: Evidence;
    actions: Action[];
  }
  export interface OperatorStatus {
    report_operator: boolean;
  }

  /** 운영자 허용 목록에 있는지. 목록이 비었거나 형식이 틀리면 아무도 운영자가 아니다 */
  function isOperator(userId: string): boolean {
    const configured = process.env.KNITTINGLOG_OPERATOR_USER_IDS;
    const ids = configured?.split(",").map((id) =>
      id.trim().toLowerCase(),
    ) ?? [];
    const valid = ids.length > 0 && ids.every((id) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id),
    );
    return valid && ids.includes(userId.toLowerCase());
  }

  async function operator(tx: K.Tx, authorization: string | undefined): Promise<string> {
    const actor = await AuthProvider.actor(authorization, tx);
    if (!isOperator(actor.id)) {
      K.fail(403, "FORBIDDEN", "신고 운영 권한이 필요합니다.");
    }
    return actor.id;
  }

  /** 로그인한 사용자가 신고 운영자인지. 앱이 신고 관리 메뉴를 보여 줄지 정할 때 쓴다 */
  export async function status(authorization: string | undefined): Promise<OperatorStatus> {
    return K.transaction(async (tx) => {
      const actor = await AuthProvider.actor(authorization, tx);
      return { report_operator: isOperator(actor.id) };
    });
  }

  function evidence(row: reports): Evidence {
    const value = row.target_snapshot;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      K.fail(500, "DATA_INTEGRITY", "신고 증거를 확인할 수 없습니다.");
    }
    const common = {
      schema_version: value.schema_version,
      source_updated_at: value.source_updated_at,
    };
    if (common.schema_version !== 1 || typeof common.source_updated_at !== "string") K.fail(
      500,
      "DATA_INTEGRITY",
      "신고 증거 형식이 올바르지 않습니다.",
    );
    if ((value.handle !== null && typeof value.handle !== "string") ||
        (value.nickname !== null && typeof value.nickname !== "string") ||
        (value.biography !== null && typeof value.biography !== "string")) K.fail(
          500,
          "DATA_INTEGRITY",
          "사용자 증거를 확인할 수 없습니다.",
        );
    return {
      schema_version: 1,
      source_updated_at: common.source_updated_at,
      handle: value.handle,
      nickname: value.nickname,
      biography: value.biography,
    };
  }

  const actionView = (row: report_actions): Action => ({
    id: row.id,
    report_id: row.report_id,
    actor_user_id: row.created_by,
    action_code: row.action_code as ActionCode,
    reason: row.reason,
    result: row.result as Action["result"],
  });
  async function detail(tx: K.Tx, row: reports): Promise<Detail> {
    const reporter = await tx.users.findFirst({ where: { id: row.reporter_id, deleted_at: null } });
    return { id: row.id, reporter_id: row.reporter_id, target_user_id: row.target_user_id,
      reason_code: row.reason_code, detail: row.detail, status: row.status,
      reporter: reporter ? { handle: reporter.handle, nickname: reporter.nickname } : null,
      created_at: row.created_at.toISOString(),
      target_snapshot: evidence(row), actions: (await tx.report_actions.findMany({ where: { report_id: row.id },
        orderBy: [{ created_at: "asc" }, { id: "asc" }],
      })).map(actionView) };
  }

  export async function queue(authorization: string | undefined, query: OperatorQuery): Promise<Detail[]> {
    K.keys(query, ["status"]);
    return K.transaction(async (tx) => {
      await operator(tx, authorization);
      const rows = await tx.reports.findMany({ where: { deleted_at: null, ...(query.status ? { status: query.status } : {}) },
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
      });
      return Promise.all(rows.map((row) => detail(tx, row)));
    });
  }

  export async function inspect(authorization: string | undefined, id: string): Promise<Detail> {
    return K.transaction(async (tx) => {
      await operator(tx, authorization);
      const row = await tx.reports.findFirst({ where: { id, deleted_at: null } });
      if (!row) K.fail(404, "NOT_FOUND", "신고를 찾을 수 없습니다.");
      return detail(tx, row);
    });
  }

  /**
   * @evidence docs/requirements.md#64-신고 운영자 조치를 권한과 작업 식별자로 기록하고 신고 이력을 보존한다.
   */
  export async function action(authorization: string | undefined, reportId: string, input: ActionInput): Promise<Action> {
    K.keys(input, ["operation_id", "action_code", "reason", "expected_status"]);
    if (!input.reason.trim()) K.fail(
      400,
      "INVALID_INPUT",
      "조치 사유를 입력하세요.",
    );
    return K.transaction(async (tx) => {
      const actorId = await operator(tx, authorization);
      await K.consent(tx, actorId);
      return K.command(tx, actorId, input.operation_id, "report_action", { report_id: reportId, ...input }, async () => {
        const row = await tx.reports.findFirst({ where: { id: reportId, deleted_at: null } });
        if (!row) K.fail(404, "NOT_FOUND", "신고를 찾을 수 없습니다.");
        if (input.expected_status !== undefined && row.status !== input.expected_status) K.fail(409, "REPORT_STATE", "신고 상태가 변경됐습니다.");
        if (row.status === "closed") K.fail(409, "REPORT_STATE", "종결한 신고는 변경할 수 없습니다.");
        if (input.action_code === "review" && row.status !== "received") K.fail(409, "REPORT_STATE", "이미 검토 중인 신고입니다.");
        const status = input.action_code === "review" ? "reviewing" : "closed";
        await tx.reports.update({ where: { id: reportId }, data: {
          status, closed_at: status === "closed" ? new Date() : null, ...K.changed(actorId),
        } });
        const result: Action["result"] = { status };
        return actionView(await tx.report_actions.create({ data: {
          id: input.operation_id, report_id: reportId, action_code: input.action_code,
          reason: input.reason, result, ...K.audit(actorId),
        } }));
      });
    });
  }

  /**
   * @evidence docs/requirements.md#64-신고 허용된 신고 사유와 상세 입력을 검증하고 접수 당시 사용자 정보를 보존한다.
   */
  export async function create(authorization: string | undefined, input: Input): Promise<Receipt> {
    K.keys(input, [
      "reason_code",
      "detail",
      "target_user_id",
      "block_target",
    ]);
    if (!(["spam", "abuse", "inappropriate", "privacy", "other"] as string[]).includes(
      input.reason_code,
    ))
      K.fail(400, "INVALID_INPUT", "신고 사유가 올바르지 않습니다.");
    const userId = input.target_user_id;
    const detail = input.detail ?? null;
    if (input.reason_code === "other" && !detail?.trim()) K.fail(
      400,
      "INVALID_INPUT",
      "기타 신고는 상세 내용을 입력해야 합니다.",
    );
    const saved = await K.transaction(async (tx) => {
      const actor = await AuthProvider.actor(authorization, tx);
      await K.consent(tx, actor.id);
      const user = await tx.users.findFirst({ where: { id: userId, deleted_at: null } });
      if (!user || await K.blocked(tx, actor.id, userId)) K.fail(404, "NOT_FOUND", "신고 대상을 찾을 수 없습니다.");
      if (user.id.toLowerCase() === actor.id.toLowerCase()) K.fail(400, "SELF_RELATION", "자신을 신고할 수 없습니다.");
      const targetId = user.id;
      const snapshot: Prisma.InputJsonObject = {
        schema_version: 1, handle: user.handle, nickname: user.nickname,
        biography: user.biography, source_updated_at: user.updated_at.toISOString(),
      };
      const row = await tx.reports.create({ data: {
        reporter_id: actor.id, target_user_id: userId,
        reason_code: input.reason_code, detail, target_snapshot: snapshot, ...K.audit(actor.id),
      } });
      if (input.block_target) {
        const blocked = await SocialProvider.blockIn(tx, actor.id, targetId);
        await tx.report_actions.create({ data: {
          id: randomUUID(), report_id: row.id, action_code: "block",
          reason: detail ?? input.reason_code, result: { status: row.status, blocked_id: blocked.blocked_id },
          ...K.audit(actor.id),
        } });
      }
      const receipt: Receipt = { id: row.id, reporter_id: row.reporter_id, target_user_id: row.target_user_id,
        reason_code: row.reason_code, detail: row.detail, status: row.status };
      const notice: ReportNotifier.Report = {
        id: row.id, reason_code: row.reason_code, detail: row.detail, blocked: !!input.block_target,
        created_at: row.created_at,
        reporter: { id: actor.id, handle: actor.handle, nickname: actor.nickname },
        target: { id: user.id, handle: user.handle, nickname: user.nickname, biography: user.biography },
      };
      return { receipt, notice };
    });
    // 저장이 끝난 뒤 운영자에게 알린다. 응답을 기다리게 하지 않고, 실패해도 신고는 유지된다
    void ReportNotifier.notify(saved.notice);
    return saved.receipt;
  }
}
