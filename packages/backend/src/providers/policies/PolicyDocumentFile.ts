/**
 * 정책 문서 파일(docs/policies/*.md)을 읽어 policy_documents에 넣을 값으로 바꾼다.
 *
 * 파일 형식: 맨 위 `---` 사이에 머리말, 그 아래가 본문이다.
 *
 * ```
 * ---
 * code: terms
 * version: 2027-01-01
 * title: 이용약관
 * effective_at: 2027-01-01T00:00:00+09:00
 * requires_reconsent: true
 * ---
 * 본문…
 * ```
 *
 * 본문에 `{{…}}` 자리표시자가 남아 있으면 초안으로 본다. 초안은 테스트 DB에만 넣을 수 있다.
 */
export namespace PolicyDocumentFile {
  export interface Parsed {
    code: string;
    version: string;
    title: string;
    body: string;
    effective_at: Date;
    requires_reconsent: boolean;
    /** 채우지 않은 자리표시자 (`{{운영자 이름}}` 등) */
    placeholders: string[];
  }

  const CODE = /^[a-z][a-z0-9_]{1,63}$/;
  const VERSION = /^[A-Za-z0-9._-]{1,64}$/;
  /** 시간대가 붙은 ISO 시각만 받는다 (서버 시간대에 따라 효력 시각이 달라지지 않게) */
  const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

  export function parse(text: string): Parsed {
    const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
    const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(normalized);
    if (!match) throw new Error("파일 맨 위에 --- 로 감싼 머리말이 있어야 합니다.");
    const head = new Map<string, string>();
    for (const line of match[1]!.split("\n")) {
      if (!line.trim()) continue;
      const kv = /^([a-z_]+):\s*(.*)$/.exec(line);
      if (!kv) throw new Error(`머리말 줄을 읽을 수 없습니다: ${line}`);
      if (head.has(kv[1]!)) throw new Error(`머리말 항목이 두 번 있습니다: ${kv[1]}`);
      head.set(kv[1]!, kv[2]!.trim());
    }
    const allowed = ["code", "version", "title", "effective_at", "requires_reconsent"];
    for (const key of head.keys())
      if (!allowed.includes(key)) throw new Error(`알 수 없는 머리말 항목입니다: ${key}`);
    const need = (key: string) => {
      const v = head.get(key);
      if (!v) throw new Error(`머리말에 ${key}가 없습니다.`);
      return v;
    };

    const code = need("code");
    if (!CODE.test(code)) throw new Error(`code는 영문 소문자·숫자·밑줄이어야 합니다: ${code}`);
    const version = need("version");
    if (!VERSION.test(version)) throw new Error(`version 형식이 올바르지 않습니다: ${version}`);
    const title = need("title");
    if (title.length > 255) throw new Error("title은 255자 이하여야 합니다.");
    const at = need("effective_at");
    const effective_at = new Date(at);
    if (!INSTANT.test(at) || Number.isNaN(effective_at.getTime()))
      throw new Error(`effective_at은 시간대가 붙은 ISO 시각이어야 합니다 (예: 2027-01-01T00:00:00+09:00): ${at}`);
    const reconsent = head.get("requires_reconsent") ?? "true";
    if (reconsent !== "true" && reconsent !== "false")
      throw new Error("requires_reconsent는 true 또는 false여야 합니다.");

    const body = match[2]!.trim();
    if (!body) throw new Error("본문이 비어 있습니다.");
    const placeholders = [...new Set(body.match(/\{\{[^}]*\}\}/g) ?? [])];

    return { code, version, title, body, effective_at, requires_reconsent: reconsent === "true", placeholders };
  }
}
