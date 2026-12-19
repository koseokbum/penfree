import { G, S, today } from "./types.ts";
import type { RecordDef, Values } from "./types.ts";
import { DR } from "./values.ts";
import { asmChange, asmCurrent, histGroup } from "./shared.ts";

/** 두 날짜 사이의 주 수. 날짜가 온전하지 않으면 빈 문자열. */
export function weeksBetween(a: string, b: string): string {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(a ?? "") || !re.test(b ?? "")) return "";
  const days = (Date.parse(b) - Date.parse(a)) / 86400000;
  return days >= 0 ? String(Math.round(days / 7)) : "";
}

const weeks = (v: Values) => weeksBetween((v.from ?? "").trim(), (v.to ?? "").trim());

export const followup: RecordDef = {
  id: "followup",
  title: "외래",
  defaultBlocks: ["stable"],
  sections: [
    // 발작 없이 지낸 방문에 쓰는 짧은 블록. 첫 줄은 미리 채워 두고, 그 아래 자유 텍스트는 비우면 출력하지 않는다.
    S("stable", "[STABLE]", ["{stSz|지난 방문 이후 발작 여부}", "?{stNote@multi|자유 텍스트 (여러 줄 가능, 비우면 출력하지 않음)}"], {
      fill: { stSz: "지난 방문 후 발작 없었음." },
    }),
    S(
      "summary",
      "[SUMMARY] (최종 수정 {sDate@today})",
      [
        "!Dx: {sDx|epilepsy type, etiology (구체적 원인), syndrome}",
        "!Onset: {sOnset|YYYY경 (나이세)}",
        G("ssz", ["?SZ-{#A}: {t|분류명. 한 줄 semiology, 지속 시간}"], { addLabel: "발작 유형 추가", need: "SUMMARY의 SZ" }),
        "!EEG: {sEeg|날짜 핵심 소견|미시행}",
        "!MRI: {sMri|날짜 핵심 소견|미시행}",
        "!ASM failed: {sFail|성분명 (사유)|없음}",
        "!Surgery / device: {sSurg|날짜, 내용|없음}",
        "!Key issues: {sKey||없음}",
      ],
      { touchDate: "sDate" },
    ),
    S("visit", "[VISIT]", ["Date: {date@today}", "Type: 재진", "Informants: {inf||환자;환자, 배우자;환자, 부모;환자, 자녀}"]),
    S("interval", "[INTERVAL] {from|지난 방문일} ~ {to@today}[[ ({weeks|N}주)]]", [
      G("isz", ["SZ-{#A}: {n|N회|0회;1회;2회;3회}[[ ({d|날짜들})]]"], { countFrom: "ssz" }),
      "Last seizure: {lastSz|YYYY-MM-DD (SZ-ID)}",
      "Seizure diary: {diary||있음, 확인함;있음;없음}",
      "Triggers: {iTrig||없음;수면 부족;음주;약 누락}",
      "Injury: {iInj||없음}",
      "Emergency visit: {er||없음}",
      "New event type: {newEv|새 ID와 블록|없음}",
      "Mood: {mood||변화 없음;우울감 없음}",
      "Sleep: {sleep|N시간}",
      "Life changes: {life||없음}",
      "Pregnancy plan: {preg||없음;변동 없음}",
      "Patient concerns: {concern||없음}",
    ]),
    asmCurrent(),
    S("exam", "[EXAM]", ["{exam|변화 없음이면: 신경학적 진찰 이상 없음 (날짜)}"]),
    S("inv", "[INVESTIGATIONS]", ["{inv@multi|새 결과. 뇌파는 EEG: 한 줄 요약으로|새 결과 없음}"]),
    S("assess", "[ASSESSMENT]", [
      "!Seizure control: {ctrl|seizure-free (마지막 발작 날짜) / uncontrolled. 유형별 빈도|seizure-free;uncontrolled}",
      "!Change from last visit: {change||improved;unchanged;worse;판단 불가}",
      "!ASM tolerability: {tol||양호}",
      `!Drug resistance: {dr||${DR}}[[ ({drB|근거})]]`,
      "!Other: {other||없음}",
    ]),
    S("plan", "[PLAN]", [
      G("plan", ["?{#n}. {label@seed}: {t}"], {
        addLabel: "항목 추가",
        need: "PLAN",
        seed: [{ label: "ASM" }, { label: "Investigation" }, { label: "Education" }, { label: "Follow-up" }],
      }),
    ]),
    asmChange(),
    S("hist", "[ASM HISTORY] (용량 = 하루 총량)", [histGroup()], { optional: true }),
  ],
  // 발작 없이 안정 / 요약 / 방문·구간 / 약물 / 진찰·검사 / 평가·계획
  groups: [["stable"], ["summary"], ["visit", "interval"], ["asm"], ["exam", "inv"], ["assess", "plan", "chg", "hist"]],
  calc: { weeks, adhW: weeks },
  suggest: {
    exam: (v) => `신경학적 진찰 이상 없음 (${v.date ?? today()})`,
    "plan.0.t": () => "변경 없음",
  },
};
