// 노트패드의 확장 엔진. 화면과 떼어 놓은 순수 함수만 둔다(engine.test.ts가 시험한다).
//
// 단어 경계(스페이스·Enter·구두점)를 칠 때 커서 바로 앞 토큰을 본다.
//   t                 -> 오늘 날짜 (YYYY-MM-DD)
//   d / dd / ddd      -> 1·2·3일 전 날짜, d5 -> "5일" (d1~d99, 기간)
//   m / mm / mmm      -> "1개월"·"2개월"·"3개월", m5 -> "5개월" (m1~m99). 정확한 날짜를 모를 때 쓴다.
//   w / ww / www      -> "1주"·"2주"·"3주", w5 -> "5주" (w1~w99)
//   y / yy / yyy      -> "1년"·"2년"·"3년", y5 -> "5년" (y1~y99)
//                        숫자 뒤("3 mm", "2 w")에서는 단위로 보고 그대로 둔다
//   1205              -> 올해-12-05   (실제 날짜일 때만)
//   261205 / 20261205 -> 2026-12-05   (실제 날짜일 때만)
//   13:40 / 9:05      -> 13시 40분 / 9시 5분 (0~23시, 00~59분일 때만. 13:00 -> 13시)
//   사전의 약어        -> 풀어 쓴 말   (대소문자를 가리지 않는다: LEV·lev·Lev. 대소문자가 꼭 같은 것을 먼저 찾는다.
//                                    약어마다 "대소문자 구분"(exact)을 켜면 꼭 같을 때만 푼다)
// 한글 자판 상태로 친 것도 같은 자리의 영문으로 읽어 본다(한/영을 바꾸지 않고 쓰게):
//   ㅅ -> t, ㅇㅇ -> dd, ㅛㅛ -> yy, ㅡㅡ -> mm, ㅡ5 -> m5, ㅣㄷㅍ -> LEV, ;ㄴㅐ메 -> ;soap
//   한글 상태에서는 대문자를 칠 수 없으므로 이때는 "대소문자 구분"을 켠 약어도 대소문자를 가리지 않는다.
// Tab을 칠 때는 위에 더해
//   ;이름             -> 사전의 간단 템플릿 본문. 본문의 «힌트»는 채울 칸이고 {today}는 오늘 날짜다.
//                        «=값»은 기본값이 든 칸이다. 선택된 채 Tab을 치면 값을 확정하고 다음 칸으로 간다.
import { digitsToDate } from "./dates.ts";
import { hangulToLatin } from "../ui/hangul.ts";

export interface Abbrev {
  key: string;
  text: string;
  /** true면 대소문자까지 같을 때만 푼다. 기본(없음·false)은 대소문자를 가리지 않는다(LEV, lev, Lev 모두). */
  exact?: boolean;
}
export interface Snippet {
  name: string;
  body: string;
}
export interface Dict {
  version: 1;
  abbrevs: Abbrev[];
  snippets: Snippet[];
  /** 노트패드 위 띠의 간단 템플릿 단추. 칸마다 간단 템플릿 이름, 빈 칸은 "". 정한 적이 없으면 없다. */
  quick?: string[];
  /** 노트패드 아래 "항상 보임" 자리(왼쪽1, 오른쪽1, 왼쪽2, 오른쪽2)에 띄울 간단 템플릿 이름, 빈 칸은 "". 정한 적이 없으면 없다. */
  pinned?: string[];
}

/** 확장 한 번. text의 [from, to)를 insert로 바꾸고 select 범위를 선택한다. */
export interface Edit {
  from: number;
  to: number;
  insert: string;
  /** 바꾼 뒤 선택할 범위(같으면 커서). 문서 전체 기준 위치. */
  select: [number, number];
  /** 날짜·기간(t, d, w, m, y, 숫자 날짜)을 풀었으면 true. 이때 Windows 보조 스크립트가 자판을 한글로 돌린다. */
  korean?: boolean;
  /** 되돌릴 때 다시 넣을 원래 글자(토큰 + 친 트리거 글자). */
  original: string;
}

/** 확장을 일으키는 글자. Tab은 따로 다룬다. */
export const TRIGGERS = new Set([" ", "\n", ",", ".", ";", ":", ")", "]"]);

/** 토큰 앞에 붙어 있어도 떼고 보는 여는 괄호·따옴표. */
const LEAD = /^[(\["'“‘]+/;

/** 커서 바로 앞, 공백 뒤부터 커서까지의 토큰. 여는 괄호는 뗀다. */
export function tokenBefore(text: string, caret: number): { start: number; token: string } {
  let i = caret;
  while (i > 0 && !/\s/.test(text[i - 1])) i--;
  const raw = text.slice(i, caret);
  const lead = LEAD.exec(raw)?.[0].length ?? 0;
  return { start: i + lead, token: raw.slice(lead) };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** now(YYYY-MM-DD)에서 n일 전 날짜. 달·해가 바뀌는 것은 Date가 맞춘다. */
export function daysAgo(now: string, n: number): string {
  const [y, m, d] = now.split("-").map(Number);
  const x = new Date(y, m - 1, d - n);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

/** 기간 글자와 붙일 단위. */
const PERIOD_UNIT: Record<string, string> = { m: "개월", w: "주", y: "년" };

/** m·mm·mmm·m1~m99(개월), w…(주), y…(년), d1~d99(일): "N개월"·"N주"·"N년"·"N일". 아니면 null. */
export function periodToken(token: string): string | null {
  const d = /^d([1-9]\d?)$/.exec(token);
  if (d) return `${Number(d[1])}일`;
  const x = /^([mwy])(?:\1{0,2}|([1-9]\d?))$/.exec(token);
  if (!x) return null;
  const n = x[2] ? Number(x[2]) : token.length;
  return `${n}${PERIOD_UNIT[x[1]]}`;
}

/**
 * 시각 H:MM·HH:MM(0~23시, 00~59분)을 "13시 40분"으로. 정각이면 "13시", 앞의 0은 뗀다(09:05 -> 9시 5분).
 * 분은 꼭 두 자리여야 한다: "2:1"(비율) 같은 것은 그대로 둔다. 시각이 아니면 null.
 */
export function timeToken(token: string): string | null {
  const t = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(token);
  if (!t) return null;
  const h = Number(t[1]);
  const m = Number(t[2]);
  return m === 0 ? `${h}시` : `${h}시 ${m}분`;
}

/** 약어·날짜 토큰을 풀어 쓴 말. 바꿀 것이 없으면 null. */
export function expandToken(token: string, dict: Dict, now: string): string | null {
  if (!token) return null;
  if (token === "t") return now;
  if (/^d{1,3}$/.test(token)) return daysAgo(now, token.length);
  const period = periodToken(token);
  if (period !== null) return period;
  if (/^\d{4}$/.test(token)) return digitsToDate(now.slice(0, 4) + token, now);
  if (/^(\d{6}|\d{8})$/.test(token)) return digitsToDate(token, now);
  const time = timeToken(token);
  if (time !== null) return time;
  const lower = token.toLowerCase();
  const hit =
    dict.abbrevs.find((a) => a.key && a.key === token) ??
    dict.abbrevs.find((a) => a.key && !a.exact && a.key.toLowerCase() === lower);
  return hit ? hit.text : null;
}

const HANGUL = /[\u3131-\u318e\uac00-\ud7a3]/;

/** 한글이 섞인 토큰이면 같은 자판 자리의 영문 소문자, 아니면 null. */
export function latinOf(token: string): string | null {
  return HANGUL.test(token) ? hangulToLatin(token) : null;
}

/** 한글 자판으로 친 토큰(영문으로 바꾼 것)을 푼다. 날짜 규칙은 같고, 약어는 대소문자를 가리지 않는다. */
function expandLatin(latin: string, dict: Dict, now: string): string | null {
  const date = expandToken(latin, { version: 1, abbrevs: [], snippets: [] }, now);
  if (date !== null) return date;
  const hit = dict.abbrevs.find((a) => a.key && a.key.toLowerCase() === latin);
  return hit ? hit.text : null;
}

/**
 * 간단 템플릿 본문의 {today}를 오늘 날짜로 바꾸고, 치기 쉬운 <<힌트>>·<<=값>>을 칸 «힌트»·«=값»으로 바꾼다.
 */
export function fillSnippet(body: string, now: string): string {
  return body.replaceAll("{today}", now).replace(/<<([^<>«»\n]*)>>/g, "«$1»");
}

/** 채울 칸 «…». from 이후 첫 칸의 [시작, 끝). 없으면 null. */
export function nextField(text: string, from: number): [number, number] | null {
  const s = text.indexOf("«", from);
  if (s < 0) return null;
  const e = text.indexOf("»", s);
  return e < 0 ? null : [s, e + 1];
}

/** before 이전에서 끝나는 마지막 칸 «…». 없으면 null. */
export function prevField(text: string, before: number): [number, number] | null {
  const e = text.lastIndexOf("»", before - 1);
  if (e < 0) return null;
  const s = text.lastIndexOf("«", e);
  return s < 0 ? null : [s, e + 1];
}

/**
 * 기본값이 든 칸 «=값». 이 칸이 통째로 선택된 채 Tab을 치면 값을 확정하고(«= » 괄호를 떼고)
 * 다음 칸을 선택한다. 고칠 때는 선택된 칸 위에 그냥 덮어 쓴다. 기본값 칸이 아니면 null.
 */
export function acceptDefault(text: string, selStart: number, selEnd: number): Edit | null {
  const m = /^«=([^«»\n]*)»$/.exec(text.slice(selStart, selEnd));
  if (!m) return null;
  const value = m[1];
  const after = selStart + value.length;
  const rest = text.slice(0, selStart) + value + text.slice(selEnd);
  const f = nextField(rest, after);
  return { from: selStart, to: selEnd, insert: value, select: f ?? [after, after], original: m[0] };
}

/**
 * Alt+↑/↓: 커서가 있는 줄(선택이 걸친 줄 모두)을 한 줄 위/아래로 옮긴다. 커서·선택도 함께 옮긴다.
 * 맨 위 줄을 위로, 맨 아래 줄을 아래로 옮기려 하면 null.
 */
export function moveLines(text: string, selStart: number, selEnd: number, dir: "up" | "down"): Edit | null {
  const start = text.lastIndexOf("\n", selStart - 1) + 1;
  // 선택이 다음 줄 맨 앞에서 끝나면 그 줄은 옮기지 않는다.
  const endPos = selEnd > selStart && text[selEnd - 1] === "\n" ? selEnd - 1 : selEnd;
  const nl = text.indexOf("\n", endPos);
  const end = nl === -1 ? text.length : nl; // 블록 끝(줄바꿈 앞)
  const block = text.slice(start, end);
  if (dir === "up") {
    if (start === 0) return null;
    const prevStart = text.lastIndexOf("\n", start - 2) + 1;
    const prevLine = text.slice(prevStart, start - 1);
    const shift = start - prevStart; // 윗줄 길이 + 줄바꿈
    return {
      from: prevStart,
      to: end,
      insert: block + "\n" + prevLine,
      select: [selStart - shift, selEnd - shift],
      original: text.slice(prevStart, end),
    };
  }
  if (nl === -1) return null;
  const nextEnd = text.indexOf("\n", end + 1);
  const nextLine = text.slice(end + 1, nextEnd === -1 ? text.length : nextEnd);
  const shift = nextLine.length + 1;
  return {
    from: start,
    to: end + 1 + nextLine.length,
    insert: nextLine + "\n" + block,
    select: [selStart + shift, selEnd + shift],
    original: text.slice(start, end + 1 + nextLine.length),
  };
}

/** 남아 있는(채우지 않은) 칸 수. */
/**
 * Ctrl+Shift+K: 커서가 있는 줄(선택이 걸친 줄 모두)을 줄바꿈까지 지운다. 커서는 다음 줄의 같은 칸으로,
 * 마지막 줄이면 윗줄의 같은 칸으로 간다. 지울 것이 없으면 null.
 */
export function deleteLines(text: string, selStart: number, selEnd: number): Edit | null {
  if (!text) return null;
  const lineStart = text.lastIndexOf("\n", selStart - 1) + 1;
  // 선택이 다음 줄 맨 앞에서 끝나면 그 줄은 지우지 않는다.
  const endPos = selEnd > selStart && text[selEnd - 1] === "\n" ? selEnd - 1 : selEnd;
  const nlAt = text.indexOf("\n", endPos);
  const col = selStart - lineStart;
  let from: number, to: number, caret: number;
  if (nlAt !== -1) {
    from = lineStart;
    to = nlAt + 1;
    const nextEnd = text.indexOf("\n", to);
    caret = from + Math.min(col, (nextEnd === -1 ? text.length : nextEnd) - to);
  } else if (lineStart > 0) {
    from = lineStart - 1; // 마지막 줄: 앞 줄바꿈을 함께 지운다
    to = text.length;
    const prevStart = text.lastIndexOf("\n", from - 1) + 1;
    caret = prevStart + Math.min(col, from - prevStart);
  } else {
    from = 0;
    to = text.length;
    caret = 0;
  }
  return { from, to, insert: "", select: [caret, caret], original: text.slice(from, to) };
}

export function countFields(text: string): number {
  return text.match(/«[^«»\n]*»/g)?.length ?? 0;
}

/**
 * 커서 앞 토큰을 trigger(친 글자)로 확장한다. trigger가 Tab("\t")이면 간단 템플릿도 본다.
 * Tab은 글자를 넣지 않고, 다른 트리거는 확장한 말 뒤에 그 글자를 붙인다.
 */
export function planExpansion(text: string, caret: number, trigger: string, dict: Dict, now: string): Edit | null {
  const { start, token } = tokenBefore(text, caret);
  if (!token) return null;
  const tab = trigger === "\t";
  const typed = tab ? "" : trigger;

  if (tab && token.startsWith(";")) {
    const name = token.slice(1);
    const nameLatin = latinOf(name);
    const sn =
      dict.snippets.find((x) => x.name && x.name === name) ??
      (nameLatin ? dict.snippets.find((x) => x.name && x.name.toLowerCase() === nameLatin) : undefined);
    if (sn) {
      const body = fillSnippet(sn.body, now);
      const field = nextField(body, 0);
      const sel: [number, number] = field
        ? [start + field[0], start + field[1]]
        : [start + body.length, start + body.length];
      return { from: start, to: caret, insert: body, select: sel, original: token };
    }
  }
  if (!tab && !TRIGGERS.has(trigger)) return null;
  // 토큰 끝의 구두점은 떼고 비교한다 (예: "LEV," 다음에 스페이스).
  const m = /^(.*?)([,.;:)\]]*)$/.exec(token)!;
  // "3 mm", "1.5 m", "2 w", "3 y"처럼 숫자 바로 뒤의 m·w·y 꼴은 단위로 보고 풀지 않는다.
  const latin = latinOf(m[1]);
  const isMonth = periodToken(m[1]) !== null || (latin !== null && periodToken(latin) !== null);
  if (isMonth && /(^|\s)\d+([.,]\d+)?\s*$/.test(text.slice(0, start))) return null;
  const out = expandToken(m[1], dict, now) ?? (latin !== null ? expandLatin(latin, dict, now) : null);
  if (out === null) return null;
  const insert = out + m[2] + typed;
  const end = start + insert.length;
  const korean = isDateOrPeriod(m[1]) || (latin !== null && isDateOrPeriod(latin));
  return { from: start, to: caret, insert, select: [end, end], original: token + typed, ...(korean ? { korean } : {}) };
}

/** 날짜·기간 규칙에 걸리는 토큰인가 (실제로 풀리는지는 expandToken이 정한다). */
function isDateOrPeriod(w: string): boolean {
  return w === "t" || /^d{1,3}$/.test(w) || periodToken(w) !== null || /^(\d{4}|\d{6}|\d{8})$/.test(w) || timeToken(w) !== null;
}

/** 사전에서 앞부분이 맞는 후보(약어 키, ;간단 템플릿 이름). 약어는 "대소문자 구분"을 켠 것만 대소문자를 가린다. 2글자부터. */
export function candidates(token: string, dict: Dict, max = 9): { label: string; insert: string; snippet: boolean }[] {
  if (token.startsWith(";")) {
    const p = token.slice(1);
    return dict.snippets
      .filter((x) => x.name && x.name.startsWith(p))
      .slice(0, max)
      .map((x) => ({ label: ";" + x.name, insert: x.body, snippet: true }));
  }
  if (token.length < 2) return [];
  return dict.abbrevs
    .filter((a) => a.key && (a.exact ? a.key.startsWith(token) : a.key.toLowerCase().startsWith(token.toLowerCase())))
    .slice(0, max)
    .map((a) => ({ label: `${a.key} → ${a.text}`, insert: a.text, snippet: false }));
}

/** 문서 text에 edit를 적용한 결과(시험·대체 경로용). */
export function applyEdit(text: string, e: Edit): string {
  return text.slice(0, e.from) + e.insert + text.slice(e.to);
}

/** 방금 한 확장 e를 되돌리는 Edit. 원래 친 글자로 돌아가고 커서는 그 뒤에 둔다. */
export function revertEdit(e: Edit): Edit {
  const end = e.from + e.original.length;
  return { from: e.from, to: e.from + e.insert.length, insert: e.original, select: [end, end], original: e.insert };
}

/** 소문자로 쓰면 기록에 흔히 나오는 영어 낱말과 겹치는 약어. */
const ENGLISH_WORDS = new Set(["per", "pre", "post", "and", "for", "not", "can", "may", "via", "pro", "con", "all", "one", "day"]);

/** 사전 점검: 비었거나 겹치는 키·이름. */
export function dictProblems(d: Dict): string[] {
  const out: string[] = [];
  const dup = (xs: string[]) => [...new Set(xs.filter((x, i) => x && xs.indexOf(x) !== i))];
  for (const k of dup(d.abbrevs.map((a) => a.key))) out.push(`약어 "${k}"가 두 번 이상 있다. 먼저 등록한 것이 쓰인다.`);
  for (const k of dup(d.snippets.map((s) => s.name))) out.push(`간단 템플릿 ";${k}"가 두 번 이상 있다. 먼저 등록한 것이 쓰인다.`);
  const loose = d.abbrevs.filter((a) => a.key && !a.exact).map((a) => a.key.toLowerCase());
  for (const k of dup(loose)) if (!dup(d.abbrevs.map((a) => a.key)).some((x) => x.toLowerCase() === k))
    out.push(`약어 "${k}"가 대소문자만 다르게 두 번 이상 있다. 대소문자가 꼭 같은 것이 먼저, 그다음은 먼저 등록한 것이 쓰인다.`);
  const words = d.abbrevs.filter((a) => a.key && !a.exact && ENGLISH_WORDS.has(a.key.toLowerCase())).map((a) => a.key);
  if (words.length) out.push(`${words.join(", ")}: 소문자로 쓰면 영어 낱말(예: per day)과 겹친다. 겹치는 게 싫으면 "대소문자 구분"을 켠다.`);
  if (d.abbrevs.some((a) => !a.key && a.text)) out.push("약어 칸이 빈 줄이 있다. 그 줄은 쓰이지 않는다.");
  if (d.snippets.some((s) => !s.name && s.body)) out.push("이름이 빈 간단 템플릿이 있다. 그 간단 템플릿은 쓰이지 않는다.");
  if (d.abbrevs.some((a) => /\s/.test(a.key))) out.push("약어에 공백이 들어 있으면 풀리지 않는다.");
  if (d.abbrevs.some((a) => a.key && (/^(t|d{1,3}|\d+)$/i.test(a.key) || periodToken(a.key.toLowerCase()) !== null))) out.push("t, d·dd·ddd, m·mm·mmm·m5, w·ww·www·w5, y·yy·yyy·y5 같은 꼴과 숫자만인 약어는 날짜 규칙과 겹친다. 날짜가 먼저다.");
  return out;
}
