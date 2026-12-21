import type { tags } from "typia";

export namespace RecordProvider {
  export type Record = {
    id: string;
    workspace_id: string;
    author_id: string;
    author_name: string;
    source: "manual" | "timer";
    body: null | string;
    duration_seconds: number;
    recorded_at: string;

    /**
     * 기록에 붙인 사진의 저장 객체 id. 없으면 null
     */
    photo_object_id: null | string;
  };
  export type Create = {
    operation_id?: undefined | string;
    source: "manual" | "timer";
    body: null | string;
    duration_seconds: number;
    recorded_at: string;

    /**
     * 본인이 올린 사진 한 장. 생략하거나 null이면 사진 없음
     */
    photo_object_id?:
      | null
      | undefined
      | (string &
          tags.TagBase<{
            target: "string";
            kind: "format";
            value: "uuid";
            validate: '$importInternal("isFormatUuid")($input)';
            exclusive: ["format", "pattern"];
            schema: {
              format: "uuid";
            };
          }>);
  };
  export type Update = {
    body?: null | undefined | string;
    duration_seconds?: undefined | number;

    /**
     * 사진 교체는 새 id, 사진 빼기는 null
     */
    photo_object_id?:
      | null
      | undefined
      | (string &
          tags.TagBase<{
            target: "string";
            kind: "format";
            value: "uuid";
            validate: '$importInternal("isFormatUuid")($input)';
            exclusive: ["format", "pattern"];
            schema: {
              format: "uuid";
            };
          }>);
  };
  export type Comment = {
    id: string;
    record_id: string;
    author_id: string;
    author_name: string;
    body: string;
  };
  export type Text = { operation_id?: undefined | string; body: string };
  export type Reaction = {
    id: string;
    record_id: string;
    user_id: string;
    emoji_code: string;
  };
}
