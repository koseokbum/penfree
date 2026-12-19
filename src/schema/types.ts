// 양식 정의의 타입과 줄 문법 해석기.
//
// 줄 문법
//   "Label: {key|힌트|값1;값2}"   칸. 힌트와 한 번 클릭 값(;로 구분)은 생략할 수 있다.
//   {key@today}                   오늘 날짜로 시작하는 칸
//   {key@dose}                    용량 칸. 화면에서는 아침·점심·저녁·취침 네 칸(점심·취침은 0으로 시작)이고,
//                                 "a-b-c-d"로 저장한다. 출력에 하루 총량을 붙인다
//   {key@multi}                   여러 줄 칸
//   {key@seed}                    미리 채워 두는 칸. 줄이 비었는지 볼 때 세지 않는다
//   {key@drug}                    약 이름 칸. 앞 세 글자부터 Tab이나 →로 성분명을 자동 완성한다
//   값 목록이 +로 시작하면        클릭할 때 바꾸지 않고 ", "로 덧붙인다
//   [[ ... ]]                     안의 칸이 모두 비면 통째로 빠지는 부분
//   {#A} {#1} {#n}                묶음 안에서 줄 번호: 글자, 숫자, 출력되는 줄만 센 숫자
//   줄 맨 앞 !                    판단을 적는 줄. 비면 "미확인"으로 채우지 않고 남은 칸으로 알린다
//   줄 맨 앞 ?                    비면 출력하지 않는 줄

export type Fmt = "today" | "dose" | "multi" | "seed" | "drug";

export type Slot = {
  kind: "slot";
  key: string;
  hint: string;
  chips: string[];
  append: boolean;
  fmt?: Fmt;
};
export type Lit = { kind: "lit"; text: string };
export type Opt = { kind: "opt"; toks: (Lit | Slot)[] };
export type Tok = Lit | Slot | Opt;

export type Mode = "hx" | "judge" | "omit";
export type Line = { kind: "line"; mode: Mode; toks: Tok[] };

export type Group = {
  kind: "group";
  group: string;
  lines: Line[];
  min: number;
  addLabel: string;
  /** 줄이 하나도 출력되지 않을 때 대신 쓰는 말 */
  empty?: string;
  /** 묶음 사이와 뒤에 빈 줄을 넣는다 (SZ-A 블록 등) */
  block?: boolean;
  /** 줄 수를 다른 묶음에 맞춘다 */
  countFrom?: string;
  /** 새 줄에 미리 채울 값 */
  seed?: Record<string, string>[];
  /** 비어 있으면 남은 칸으로 알릴 이름 */
  need?: string;
  /**
   * 한 줄을 줄 문법 대신 직접 출력한다([ASM CHANGE]처럼 값에 따라 모양이 달라질 때). 화면은 lines대로 그린다.
   * get은 그 줄의 칸 값(날짜 줄여 쓰기를 바꾼 뒤), unknown은 미확인을 세고 "미확인"을 돌려준다.
   */
  format?: (get: (key: string) => string, unknown: () => string) => string[];
};

export type Item = Line | Group;

export type Section = {
  id: string;
  header: Line;
  items: Item[];
  /** 내용이 비면 섹션을 통째로 뺀다 */
  optional?: boolean;
  /** 이 섹션을 고치면 오늘 날짜로 바꿀 칸 */
  touchDate?: string;
  /** 새 기록에서 미리 채워 두는 값. 고치거나 지울 수 있다 */
  fill?: Values;
};

export type Values = Record<string, string>;

export type RecordDef = {
  id: string;
  title: string;
  sections: Section[];
  /** 앱을 열었을 때 미리 골라 둔 블록의 id */
  defaultBlocks?: string[];
  /** 섹션 id의 묶음. 묶음 사이에는 빈 줄을 두 개 둔다 (헤더와 순서는 그대로). */
  groups?: string[][];
  /** 비어 있을 때 다른 칸에서 계산해 채우는 값 */
  calc?: Record<string, (v: Values) => string>;
  /** 칸에 초점이 갔을 때 맨 앞에 보여 줄 제안 값 */
  suggest?: Record<string, (v: Values) => string>;
  /** 본문 외에 함께 만들어 주는 글 (뇌파 한 줄 요약 등) */
  extras?: { title: string; text: (v: Values) => string }[];
};

function parseSlot(inner: string): Slot {
  const [keyfmt, hint = "", chipStr = ""] = inner.split("|");
  const [key, fmt] = keyfmt.split("@");
  const append = chipStr.startsWith("+");
  const chips = chipStr.replace(/^\+/, "").split(";").map((s) => s.trim()).filter(Boolean);
  return { kind: "slot", key, hint, chips, append, fmt: fmt as Fmt | undefined };
}

function parseFlat(src: string): (Lit | Slot)[] {
  const out: (Lit | Slot)[] = [];
  const re = /\{([^{}]+)\}/g;
  let pos = 0;
  for (const m of src.matchAll(re)) {
    if (m.index > pos) out.push({ kind: "lit", text: src.slice(pos, m.index) });
    out.push(m[1].startsWith("#") ? { kind: "lit", text: `{${m[1]}}` } : parseSlot(m[1]));
    pos = m.index + m[0].length;
  }
  if (pos < src.length) out.push({ kind: "lit", text: src.slice(pos) });
  // 이웃한 글자 조각을 합친다 ({#A} 같은 줄 번호가 조각을 나누기 때문).
  const merged: (Lit | Slot)[] = [];
  for (const t of out) {
    const last = merged[merged.length - 1];
    if (t.kind === "lit" && last?.kind === "lit") last.text += t.text;
    else merged.push(t);
  }
  return merged;
}

/** 줄 문법을 해석한다. */
export function L(src: string): Line {
  let mode: Mode = "hx";
  if (src.startsWith("!")) mode = "judge";
  else if (src.startsWith("?")) mode = "omit";
  if (mode !== "hx") src = src.slice(1);
  const toks: Tok[] = [];
  const re = /\[\[(.*?)\]\]/g;
  let pos = 0;
  for (const m of src.matchAll(re)) {
    toks.push(...parseFlat(src.slice(pos, m.index)));
    toks.push({ kind: "opt", toks: parseFlat(m[1]) });
    pos = m.index + m[0].length;
  }
  toks.push(...parseFlat(src.slice(pos)));
  return { kind: "line", mode, toks };
}

export function G(group: string, lines: string[], opts: Partial<Omit<Group, "kind" | "group" | "lines">> = {}): Group {
  return { kind: "group", group, lines: lines.map(L), min: 1, addLabel: "줄 추가", ...opts };
}

export function S(id: string, header: string, items: (string | Item)[], opts: Partial<Section> = {}): Section {
  return { id, header: L(header), items: items.map((i) => (typeof i === "string" ? L(i) : i)), ...opts };
}

/** 섹션 id -> 묶음 번호. 묶음에 없는 섹션은 표에 없다. */
export function groupIndex(def: RecordDef): Map<string, number> {
  const out = new Map<string, number>();
  def.groups?.forEach((ids, i) => ids.forEach((id) => out.set(id, i)));
  return out;
}

/** 줄 머리의 블록 헤더 ([ASM HISTORY] 등). 화면에서 강조할 때만 쓴다. */
export const HEADER_RE = /^\[[A-Za-z ]+\]/;

export function slotsOf(line: Line): Slot[] {
  return line.toks.flatMap((t) => (t.kind === "slot" ? [t] : t.kind === "opt" ? t.toks.filter((x): x is Slot => x.kind === "slot") : []));
}

export const rowKey = (group: string, i: number, key: string) => `${group}.${i}.${key}`;
export const countKey = (group: string) => `${group}#`;

export function groupCount(g: Group, v: Values): number {
  const src = g.countFrom ?? g.group;
  const n = Number(v[countKey(src)] ?? "");
  return Math.max(g.min, Number.isFinite(n) && n > 0 ? n : g.seed?.length ?? g.min);
}

export function today(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 새 기록의 처음 값: 오늘 날짜 칸과 미리 채우는 칸. */
export function initialValues(def: RecordDef): Values {
  const v: Values = {};
  const t = today();
  for (const s of def.sections) {
    Object.assign(v, s.fill);
    for (const sl of slotsOf(s.header)) if (sl.fmt === "today") v[sl.key] = t;
    for (const it of s.items) {
      if (it.kind === "line") {
        for (const sl of slotsOf(it)) if (sl.fmt === "today") v[sl.key] = t;
      } else {
        it.seed?.forEach((row, i) => {
          for (const [k, val] of Object.entries(row)) v[rowKey(it.group, i, k)] = val;
        });
        if (it.seed) v[countKey(it.group)] = String(it.seed.length);
      }
    }
  }
  return v;
}
