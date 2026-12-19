// 여러 기록이 함께 쓰는 섹션.
import { G, S } from "./types.ts";
import type { Section } from "./types.ts";
import { addDoseTotals, formatDose } from "../render/render.ts";
import { AWARE, EFFECT, SOURCE, STOP, SZ_CLASS } from "./values.ts";

export const SZ_LINES = [
  "SZ-{#A}",
  `Classification: {cls|ILAE 2025 분류명|${SZ_CLASS}}`,
  "Semiology: {sem|증상 1 → 증상 2 → 증상 3 → postictal ( -> 를 치면 → 로 바뀐다)}",
  `Awareness: {aw||${AWARE}}[[ ({awB|근거; 출처})]]`,
  `Responsiveness: {rs||${AWARE}}[[ ({rsB|근거; 출처})]]`,
  "Duration: {dur|N~N초/분}",
  "Postictal: {post|증상, 지속 시간|없음}",
  "Frequency: {freq|N회/기간}[[ ({freqP|관찰 기간})]]",
  "First: {first|YYYY-MM-DD 또는 YYYY경}[[ ({firstAge|나이}세)]]",
  "Last: {last|YYYY-MM-DD}",
  "Timing: {timing|수면/각성, 시간대|각성 중;수면 중;각성 중과 수면 중 모두}",
  "Triggers: {trig|유발 요인|없음;수면 부족;음주;약 누락}",
  "Injury: {inj|외상, 혀 깨물기, 요실금|없음}",
  `Source: {src||${SOURCE}}`,
];

export const asmCurrent = (): Section =>
  S(
    "asm",
    "[ASM CURRENT] (기준일 {asmDate@today})",
    [
      G("asm", ["?{#n}. {drug@drug|성분명}[[ {dose@dose}]][[ | 시작 {start|날짜}]][[ | 현재 용량 시작일 {since|날짜}]]"], {
        addLabel: "약 추가",
        empty: "미확인",
      }),
      // 약 목록과 나머지 줄 사이의 구분선. 칸이 없는 줄이라 그대로 출력되고 "- "를 붙이지 않는다.
      "---------------------------",
      "PRN: {prn|성분명, 용량, 조건|없음}",
      "Adherence: 최근 {adhW|N}주 누락 {adhM|N회|없음;1회;2회}[[ (출처: {adhS|출처|환자;환자, 배우자;환자, 보호자})]]",
      "Adverse effects: {ae|증상|없음}",
      "Level: {level|날짜, 성분명, 결과|미시행}",
    ],
    // PRN은 쓰지 않는 환자가 대부분이라 "없음"으로 시작한다. 있으면 고쳐 쓴다.
    { fill: { prn: "없음" } },
  );

/**
 * [ASM HISTORY] 한 줄 (책 5장). 화면은 두 줄로 나눠 그리고, 출력은 책대로 한 줄이다.
 *   levetiracetam | 2025-11경 ~ 2026-06-15 | max 2000 mg/day | effect: no change (근거) | AE: irritability | stop: AE
 * max에 숫자만 쓰면 " mg/day"를 붙인다("200 (증량 중)" -> "200 mg/day (증량 중)").
 * 종료가 "현재"이고 stop이 비어 있으면 "-"(쓰고 있음)로 쓴다.
 */
export const HIST_LINES = [
  "?{hd@drug|성분명} | {hs|시작} ~ {he|종료|현재} | max {hmax|하루 총량 mg|모름}",
  `?effect: {heff||${EFFECT}}[[ ({heffB|근거})]] | AE: {hae|부작용|없음;평가 전} | stop: {hstop||${STOP}}`,
];

export function formatMax(x: string): string {
  const m = x.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (!m || /^mg/i.test(m[2])) return x;
  return `${m[1]} mg/day${m[2] ? ` ${m[2]}` : ""}`;
}

export function formatHistory(get: (k: string) => string, unknown: () => string): string[] {
  const or = (k: string) => get(k) || unknown();
  const end = get("he");
  const eff = get("heff") ? `${get("heff")}${get("heffB") ? ` (${get("heffB")})` : ""}` : unknown();
  const stop = get("hstop") || (end === "현재" ? "-" : unknown());
  const max = get("hmax") ? formatMax(get("hmax")) : unknown();
  return [`${or("hd")} | ${or("hs")} ~ ${end || unknown()} | max ${max} | effect: ${eff} | AE: ${or("hae")} | stop: ${stop}`];
}

/** [ASM HISTORY]의 약 묶음. 초진과 외래가 함께 쓴다. */
export const histGroup = (opts: { empty?: string } = {}) => G("hist", HIST_LINES, { addLabel: "약 추가", format: formatHistory, ...opts });

/** [ASM CHANGE]에서 변경 전 → 변경 후로 쓰는 종류. 그 밖의 종류(시작, 중단 …)는 "성분명 종류"로 쓴다. */
const CHANGE_ARROW = ["", "증량", "감량"];

/**
 * [ASM CHANGE] 한 줄 (책 5장 "변경 기록"):
 *   증량·감량  lamotrigine 100-0-100-0 (200 mg/day) → 150-0-150-0 (300 mg/day) | reason: 사유
 *   시작       lacosamide 시작 50-0-50-0 (100 mg/day) | reason: 사유
 *   중단       levetiracetam 중단 | reason: 사유
 * 그 아래 단계별 일정은 두 칸 들여 쓰고, 용량에는 하루 총량을 붙인다.
 */
export function formatChange(get: (k: string) => string, unknown: () => string): string[] {
  const drug = get("cd") || unknown();
  const kind = get("ck");
  const dose = (k: string) => (get(k) ? formatDose(get(k)) : "");
  let main: string;
  if (CHANGE_ARROW.includes(kind)) main = `${drug} ${dose("cb") || unknown()} → ${dose("ca") || unknown()}`;
  else main = `${drug} ${kind}${dose("ca") ? ` ${dose("ca")}` : ""}`;
  main += ` | reason: ${get("cr") || unknown()}`;
  const steps = get("cs")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => `  ${addDoseTotals(x)}`);
  return [main, ...steps];
}

export const asmChange = (): Section =>
  S(
    "chg",
    "[ASM CHANGE] {chgDate@today}",
    [
      G(
        "chg",
        [
          "?{cd@drug|성분명} {ck|종류|증량;감량;시작;중단} 전 {cb@dose} → 후 {ca@dose} | reason: {cr|사유}",
          "?{cs@multi|단계별 일정 (한 줄에 하나. 예: 260713 ~ 260726: 100-0-150-0)}",
        ],
        { addLabel: "약 추가", format: formatChange },
      ),
    ],
    { optional: true },
  );
