// 입력값을 책의 표기법 텍스트로 바꾼다. 화면과 무관한 순수 함수다.
import type { Group, Line, Lit, RecordDef, Section, Slot, Values } from "../schema/types.ts";
import { groupCount, groupIndex, rowKey, slotsOf } from "../schema/types.ts";
import { expandDates } from "../schema/dates.ts";

export const UNKNOWN = "미확인";

export type RenderResult = {
  text: string;
  /** 비어 있어 "미확인"으로 채운 칸의 수 */
  unknownCount: number;
  /** 비어 있는 판단 줄의 이름 */
  remaining: string[];
};

type Ctx = {
  def: RecordDef;
  v: Values;
  unknownCount: number;
  remaining: string[];
};

/** 용량 칸의 처음 값: 아침-점심-저녁-취침 중 점심과 취침은 0. 항발작약은 대부분 아침·저녁에 먹는다. */
export const DOSE_DEFAULT = ["", "0", "", "0"];

/** 저장된 용량 "a-b-c-d"를 네 칸으로 나눈다. 비어 있으면 처음 값. */
export function doseParts(raw: string | undefined): string[] {
  if (!raw?.trim()) return [...DOSE_DEFAULT];
  const p = raw.split("-");
  return [0, 1, 2, 3].map((i) => (p[i] ?? "").trim());
}

/**
 * "1000-0-1000-0" -> "1000-0-1000-0 (2000 mg/day)". 비어 있는 칸은 미확인으로 쓰고 하루 총량은 붙이지 않는다.
 * 네 칸 형식이 아니면 그대로 둔다.
 */
export function formatDose(raw: string): string {
  const s = raw.trim();
  const parts = s.split("-");
  if (parts.length === 4 && parts.some((x) => !x.trim())) return parts.map((x) => x.trim() || UNKNOWN).join("-");
  const m = s.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);
  if (!m) return s.trim();
  const total = m.slice(1).reduce((a, x) => a + Number(x), 0);
  return `${s.trim()} (${Number(total.toFixed(3))} mg/day)`;
}

/** 날짜 줄여 쓰기를 적용하는 칸: 약 이름·용량·미리 채운 칸이 아닌 모든 칸. */
export const datesOk = (s: Slot) => s.fmt !== "drug" && s.fmt !== "dose" && s.fmt !== "seed";

/** 글 안의 "a-b-c-d" 용량 뒤에 하루 총량이 없으면 붙인다. "100-0-150-0" -> "100-0-150-0 (250 mg/day)". */
export function addDoseTotals(text: string): string {
  return text.replace(/(?<![\d.\-])\d+(?:\.\d+)?-\d+(?:\.\d+)?-\d+(?:\.\d+)?-\d+(?:\.\d+)?(?![\d.\-])(?!\s*\()/g, (m) => formatDose(m));
}

/** 줄 머리의 라벨: 첫 칸 앞 글자에서 첫 ": "까지. */
export function labelOf(line: Line): string {
  const first = line.toks[0];
  if (!first || first.kind !== "lit") return "";
  const i = first.text.indexOf(": ");
  return i >= 0 ? first.text.slice(0, i + 2) : "";
}

function renderLine(ctx: Ctx, line: Line, key: (k: string) => string, idx: { letter: string; num: string; n: string }): string | null {
  // 줄여 쓴 날짜는 출력할 때도 바꾼다 (칸을 떠나기 전에 복사해도 같은 결과가 나오게).
  const raw = (s: Slot) => {
    const x = (ctx.v[key(s.key)] ?? "").trim();
    return x && datesOk(s) ? expandDates(x).trim() : x;
  };
  const calc = (s: Slot) => raw(s) || (ctx.def.calc?.[s.key]?.(ctx.v) ?? "");
  const lit = (t: Lit) => t.text.replace("{#A}", idx.letter).replace("{#1}", idx.num).replace("{#n}", idx.n);
  const slots = slotsOf(line);
  const counted = slots.filter((s) => s.fmt !== "today" && s.fmt !== "seed");

  if (counted.length > 0 && counted.every((s) => !raw(s))) {
    if (line.mode === "omit") return null;
    const label = lit({ kind: "lit", text: labelOf(line) });
    if (line.mode === "judge") {
      ctx.remaining.push(label.replace(/: $/, "") || "(이름 없는 줄)");
      return label.trimEnd();
    }
    // 라벨이 없는데 머리글이 있는 줄([INTERVAL] 등)은 칸마다 미확인을 넣는다.
    const headed = !label && line.toks[0]?.kind === "lit";
    if (!headed) {
      ctx.unknownCount++;
      return label + UNKNOWN;
    }
  }

  const val = (s: Slot) => {
    const x = calc(s);
    if (!x) {
      ctx.unknownCount++;
      return UNKNOWN;
    }
    return s.fmt === "dose" ? formatDose(x) : x;
  };
  let out = "";
  for (const t of line.toks) {
    if (t.kind === "lit") out += lit(t);
    else if (t.kind === "slot") out += val(t);
    else {
      const inner = t.toks.filter((x): x is Slot => x.kind === "slot");
      if (inner.every((s) => !calc(s))) continue;
      for (const x of t.toks) out += x.kind === "lit" ? lit(x) : val(x);
    }
  }
  return out;
}

function rowIsEmpty(g: Group, v: Values, i: number): boolean {
  return g.lines.every((ln) => slotsOf(ln).filter((s) => s.fmt !== "seed" && s.fmt !== "today").every((s) => !(v[rowKey(g.group, i, s.key)] ?? "").trim()));
}

function renderGroup(ctx: Ctx, g: Group): string[] {
  const n = groupCount(g, ctx.v);
  const blocks: string[][] = [];
  const allOmit = g.lines.every((ln) => ln.mode === "omit");
  for (let i = 0; i < n; i++) {
    // 최소 줄 수를 넘는 빈 묶음은 쓰지 않는다.
    if (rowIsEmpty(g, ctx.v, i) && (allOmit || i >= g.min)) continue;
    const idx = { letter: String.fromCharCode(65 + i), num: String(i + 1), n: String(blocks.length + 1) };
    const lines = g.format
      ? g.format(
          (k) => expandDates((ctx.v[rowKey(g.group, i, k)] ?? "").trim()).trim(),
          () => {
            ctx.unknownCount++;
            return UNKNOWN;
          },
        )
      : g.lines.map((ln) => renderLine(ctx, ln, (k) => rowKey(g.group, i, k), idx)).filter((x): x is string => x !== null);
    if (lines.length) blocks.push(lines);
  }
  if (blocks.length === 0) {
    if (g.need) ctx.remaining.push(g.need);
    if (g.empty) {
      if (g.empty === UNKNOWN) ctx.unknownCount++;
      return [g.empty];
    }
    return [];
  }
  if (!g.block) return blocks.flat();
  return blocks.flatMap((b) => [...b, ""]);
}

function sectionIsEmpty(s: Section, v: Values): boolean {
  return s.items.every((it) => {
    if (it.kind === "line") return slotsOf(it).filter((x) => x.fmt !== "today" && x.fmt !== "seed").every((x) => !(v[x.key] ?? "").trim());
    const n = groupCount(it, v);
    for (let i = 0; i < n; i++) if (!rowIsEmpty(it, v, i)) return false;
    return true;
  });
}

const NOIDX = { letter: "", num: "", n: "" };

/**
 * 번호 줄("1. lamotrigine …"), 묶음 이름 줄("SZ-A", "EV-A"), 구분선("---"), 들여 쓴 줄([ASM CHANGE]의 단계별 일정)에는
 * "- "를 붙이지 않는다. 들여 쓴 줄은 바로 위 줄에 딸린 것이다.
 */
const NO_BULLET = /^(\d+\. |[A-Z]+-[A-Z]$|-{3,}$|\s)/;

/** 내용 줄 앞에 "- "를 붙인다. 여러 줄 칸은 줄마다 붙인다. 빈 줄은 그대로. */
export function bullet(line: string): string {
  return line
    .split("\n")
    .map((x) => (!x.trim() || NO_BULLET.test(x) ? x : `- ${x}`))
    .join("\n");
}

export type RenderOpts = {
  /** 블록 헤더를 뺀 내용 줄 앞에 "- "를 붙인다 (기본값 true). 책 부록 B의 표기와 견줄 때만 끈다. */
  bullets?: boolean;
};

export function render(def: RecordDef, v: Values, opts: RenderOpts = {}): RenderResult {
  const bullets = opts.bullets ?? true;
  const ctx: Ctx = { def, v, unknownCount: 0, remaining: [] };
  const groups = groupIndex(def);
  let text = "";
  let prev: number | undefined;
  let first = true;
  for (const s of def.sections) {
    if (s.optional && sectionIsEmpty(s, v)) continue;
    const head: string[] = [];
    if (s.header.toks.length) {
      const h = renderLine(ctx, s.header, (k) => k, NOIDX);
      if (h !== null) head.push(h);
    }
    const body: string[] = [];
    for (const it of s.items) {
      if (it.kind === "line") {
        const x = renderLine(ctx, it, (k) => k, NOIDX);
        if (x !== null) body.push(x);
      } else body.push(...renderGroup(ctx, it));
    }
    const lines = [...head, ...(bullets ? body.map(bullet) : body)];
    while (lines.length && lines[lines.length - 1] === "") lines.pop();
    // 블록 사이는 빈 줄 하나, 묶음이 바뀌면 둘. 빠진 섹션은 건너뛰고 직전에 출력한 섹션과 견준다.
    const g = groups.get(s.id);
    if (!first) text += g !== prev ? "\n\n\n" : "\n\n";
    text += lines.join("\n");
    prev = g;
    first = false;
  }
  return { text, unknownCount: ctx.unknownCount, remaining: ctx.remaining };
}
