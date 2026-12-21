import type { tags } from "typia";

export namespace ReportProvider {
  export type Input = {
    reason_code: "abuse" | "inappropriate" | "other" | "privacy" | "spam";
    detail?: null | undefined | string;
    target_user_id: string &
      tags.TagBase<{
        target: "string";
        kind: "format";
        value: "uuid";
        validate: '$importInternal("isFormatUuid")($input)';
        exclusive: ["format", "pattern"];
        schema: {
          format: "uuid";
        };
      }>;
    block_target?: undefined | boolean;
  };
  export type Receipt = {
    id: string;
    reporter_id: string;
    target_user_id: string;
    reason_code: "abuse" | "inappropriate" | "other" | "privacy" | "spam";
    detail: null | string;
    status: "closed" | "received" | "reviewing";
  };
  export type OperatorQuery = {
    status?: undefined | "closed" | "received" | "reviewing";
  };
  export type Detail = {
    id: string;
    reporter_id: string;
    target_user_id: string;
    reason_code: "abuse" | "inappropriate" | "other" | "privacy" | "spam";
    detail: null | string;
    status: "closed" | "received" | "reviewing";

    /**
     * 신고한 사용자의 현재 계정 ID·닉네임. 탈퇴했으면 null
     */
    reporter: null | { handle: null | string; nickname: null | string };
    created_at: string;
    target_snapshot: ReportProvider.Evidence;
    actions: ReportProvider.Action[];
  };
  export type Evidence = {
    schema_version: number;
    handle?: null | undefined | string;
    nickname?: null | undefined | string;
    biography?: null | undefined | string;
    source_updated_at: string;
  };
  export type Action = {
    id: string;
    report_id: string;
    actor_user_id: string;
    action_code: "block" | "close" | "review";
    reason: string;
    result: {
      status: "closed" | "received" | "reviewing";
      blocked_id?: undefined | string;
    };
  };
  export type OperatorStatus = { report_operator: boolean };
  export type ActionInput = {
    operation_id: string &
      tags.TagBase<{
        target: "string";
        kind: "format";
        value: "uuid";
        validate: '$importInternal("isFormatUuid")($input)';
        exclusive: ["format", "pattern"];
        schema: {
          format: "uuid";
        };
      }>;
    action_code: "close" | "review";
    reason: string;
    expected_status?: undefined | "closed" | "received" | "reviewing";
  };
}
