import { describe, expect, it } from "vitest";
import { bullet, doseParts, formatDose, render } from "./render.ts";
import { followup, weeksBetween } from "../schema/followup.ts";
import { initial } from "../schema/initial.ts";
import { initialValues } from "../schema/types.ts";
import { completeDrug, drugMatches } from "../schema/values.ts";
import { hangulToLatin } from "../ui/hangul.ts";
import { expandDates } from "../schema/dates.ts";
import type { RecordDef } from "../schema/types.ts";

/** 양식에서 몇 블록을 뺀다. 부록 B의 증례에는 [STABLE] 블록이 없다. */
const without = (def: RecordDef, ...ids: string[]): RecordDef => ({ ...def, sections: def.sections.filter((x) => !ids.includes(x.id)) });

// 아래 기대값은 책 부록 B(b-case.qmd)의 가상 증례에서 그대로 옮긴 것이다.

const FU2_VALUES = {
  sDate: "2026-07-13",
  sDx: "focal epilepsy, structural (left hippocampal sclerosis), mesial temporal lobe epilepsy with hippocampal sclerosis",
  sOnset: "2019경 (27세)",
  "ssz#": "2",
  "ssz.0.t": "focal impaired consciousness seizure. epigastric aura → staring → oroalimentary automatism + left hand gestural automatism, 1~2분",
  "ssz.1.t": "focal to bilateral tonic-clonic seizure. 총 2회 (2025-11-08, 2026-02-21), 수면 중",
  sEeg: "2026-03-23 left anterior temporal sharp waves",
  sMri: "2026-03-30 left hippocampal sclerosis",
  sFail: "levetiracetam (2000 mg/day에서 no change, AE: irritability로 중단)",
  sSurg: "없음",
  sKey: "임신 계획 (1~2년 안), 운전 중단 중",
  date: "2026-07-13",
  inf: "환자, 배우자",
  from: "2026-04-20",
  to: "2026-07-13",
  "isz.0.n": "2회",
  "isz.0.d": "2026-05-18, 2026-06-29",
  "isz.1.n": "0회",
  lastSz: "2026-06-29 (SZ-A)",
  diary: "있음, 확인함",
  iTrig: "2026-05-18은 전날 수면 4시간",
  iInj: "없음",
  er: "없음",
  newEv: "없음",
  mood: "irritability 소실 (levetiracetam 중단 후), 우울감 없음",
  sleep: "6~7시간",
  life: "없음",
  preg: "변동 없음, folic acid 복용 중",
  concern: '"약을 더 올려도 괜찮은지"',
  asmDate: "2026-07-13",
  "asm.0.drug": "lamotrigine",
  "asm.0.dose": "100-0-100-0",
  "asm.0.start": "2026-03-09",
  "asm.0.since": "2026-05-04",
  prn: "없음",
  adhM: "2회",
  adhS: "환자",
  ae: "없음 (발진, dizziness, diplopia, 기분 변화 확인)",
  level: "미시행",
  exam: "신경학적 진찰 이상 없음 (2026-07-13)",
  inv: "새 결과 없음",
  ctrl: "uncontrolled. SZ-A 2회/12주 (이전 구간 3회/6주에서 감소), SZ-B 없음 (마지막 2026-02-21)",
  change: "improved",
  tol: "양호. levetiracetam 중단 후 irritability 소실",
  dr: "판단 보류",
  drB: "lamotrigine 증량 여지 있음",
  other: "없음",
  "plan#": "4",
  "plan.0.label": "ASM",
  "plan.0.t": "lamotrigine 증량 ([ASM CHANGE] 참조)",
  "plan.1.label": "Investigation",
  "plan.1.t": "lamotrigine level, 2026-10-05 채혈 (아침 약 복용 전)",
  "plan.2.label": "Education",
  "plan.2.t": "증량 후 dizziness, diplopia 가능성 설명",
  "plan.3.label": "Follow-up",
  "plan.3.t": "2026-10-19",
  chgDate: "2026-07-13",
  "chg#": "2",
  "chg.0.cd": "lamotrigine",
  "chg.0.ck": "증량",
  "chg.0.cb": "100-0-100-0",
  "chg.0.ca": "150-0-150-0",
  "chg.0.cr": "SZ-A 지속 (2회/12주)",
  // 날짜는 줄여 쓰고 용량의 하루 총량은 비워 둔다: 출력에서 채워진다.
  "chg.0.cs": "260713 ~ 260726: 100-0-150-0\n2026-07-27부터: 150-0-150-0",
  "chg.1.cd": "levetiracetam",
  "chg.1.ck": "중단 확인 (2026-06-15 마지막 복용)",
  "chg.1.cr": "AE (irritability)",
  "hist#": "2",
  "hist.0.hd": "levetiracetam",
  "hist.0.hs": "2025-11경",
  "hist.0.he": "2026-06-15",
  // max는 숫자만, effect의 근거는 따로 쓴다: 출력은 책과 같다.
  "hist.0.hmax": "2000",
  "hist.0.heff": "no change",
  "hist.0.heffB": "SZ-A 2~3회/월 지속",
  "hist.0.hae": "irritability, 우울감",
  "hist.0.hstop": "AE",
  "hist.1.hd": "lamotrigine",
  "hist.1.hs": "260309",
  "hist.1.he": "현재",
  "hist.1.hmax": "200 (증량 중)",
  "hist.1.heff": "평가 중",
  "hist.1.hae": "없음",
};

const FU2_TEXT = `[SUMMARY] (최종 수정 2026-07-13)
Dx: focal epilepsy, structural (left hippocampal sclerosis), mesial temporal lobe epilepsy with hippocampal sclerosis
Onset: 2019경 (27세)
SZ-A: focal impaired consciousness seizure. epigastric aura → staring → oroalimentary automatism + left hand gestural automatism, 1~2분
SZ-B: focal to bilateral tonic-clonic seizure. 총 2회 (2025-11-08, 2026-02-21), 수면 중
EEG: 2026-03-23 left anterior temporal sharp waves
MRI: 2026-03-30 left hippocampal sclerosis
ASM failed: levetiracetam (2000 mg/day에서 no change, AE: irritability로 중단)
Surgery / device: 없음
Key issues: 임신 계획 (1~2년 안), 운전 중단 중


[VISIT]
Date: 2026-07-13
Type: 재진
Informants: 환자, 배우자

[INTERVAL] 2026-04-20 ~ 2026-07-13 (12주)
SZ-A: 2회 (2026-05-18, 2026-06-29)
SZ-B: 0회
Last seizure: 2026-06-29 (SZ-A)
Seizure diary: 있음, 확인함
Triggers: 2026-05-18은 전날 수면 4시간
Injury: 없음
Emergency visit: 없음
New event type: 없음
Mood: irritability 소실 (levetiracetam 중단 후), 우울감 없음
Sleep: 6~7시간
Life changes: 없음
Pregnancy plan: 변동 없음, folic acid 복용 중
Patient concerns: "약을 더 올려도 괜찮은지"


[ASM CURRENT] (기준일 2026-07-13)
1. lamotrigine 100-0-100-0 (200 mg/day) | 시작 2026-03-09 | 현재 용량 시작일 2026-05-04
---------------------------
PRN: 없음
Adherence: 최근 12주 누락 2회 (출처: 환자)
Adverse effects: 없음 (발진, dizziness, diplopia, 기분 변화 확인)
Level: 미시행


[EXAM]
신경학적 진찰 이상 없음 (2026-07-13)

[INVESTIGATIONS]
새 결과 없음


[ASSESSMENT]
Seizure control: uncontrolled. SZ-A 2회/12주 (이전 구간 3회/6주에서 감소), SZ-B 없음 (마지막 2026-02-21)
Change from last visit: improved
ASM tolerability: 양호. levetiracetam 중단 후 irritability 소실
Drug resistance: 판단 보류 (lamotrigine 증량 여지 있음)
Other: 없음

[PLAN]
1. ASM: lamotrigine 증량 ([ASM CHANGE] 참조)
2. Investigation: lamotrigine level, 2026-10-05 채혈 (아침 약 복용 전)
3. Education: 증량 후 dizziness, diplopia 가능성 설명
4. Follow-up: 2026-10-19

[ASM CHANGE] 2026-07-13
lamotrigine 100-0-100-0 (200 mg/day) → 150-0-150-0 (300 mg/day) | reason: SZ-A 지속 (2회/12주)
  2026-07-13 ~ 2026-07-26: 100-0-150-0 (250 mg/day)
  2026-07-27부터: 150-0-150-0 (300 mg/day)
levetiracetam 중단 확인 (2026-06-15 마지막 복용) | reason: AE (irritability)

[ASM HISTORY] (용량 = 하루 총량)
levetiracetam | 2025-11경 ~ 2026-06-15 | max 2000 mg/day | effect: no change (SZ-A 2~3회/월 지속) | AE: irritability, 우울감 | stop: AE
lamotrigine | 2026-03-09 ~ 현재 | max 200 mg/day (증량 중) | effect: 평가 중 | AE: 없음 | stop: -`;

describe("부록 B 증례 재현", () => {
  it("외래 2 (2026-07-13) 전체", () => {
    const r = render(without(followup, "stable"), FU2_VALUES, { bullets: false });
    expect(r.text).toBe(FU2_TEXT);
    expect(r.remaining).toEqual([]);
  });

  it("초진의 발작 유형 블록", () => {
    const v = {
      ...initialValues(initial),
      "sz#": "2",
      "sz.0.cls": "focal impaired consciousness seizure",
      "sz.0.aw": "impaired",
      "sz.0.awB": "aura는 기억하나 그 뒤는 기억하지 못함; 출처: 환자",
      "sz.0.first": "2019경",
      "sz.0.firstAge": "27",
      "sz.1.cls": "focal to bilateral tonic-clonic seizure",
      "sz.1.aw": "impaired",
    };
    const text = render(initial, v, { bullets: false }).text;
    expect(text).toContain("SZ-A\nClassification: focal impaired consciousness seizure\n");
    expect(text).toContain("Awareness: impaired (aura는 기억하나 그 뒤는 기억하지 못함; 출처: 환자)\n");
    expect(text).toContain("First: 2019경 (27세)\n");
    expect(text).toContain("\n\nSZ-B\nClassification: focal to bilateral tonic-clonic seizure\n");
    expect(text).toContain("Awareness: impaired\nResponsiveness: 미확인\n");
    expect(text).toContain("\n\nScreening: 미확인\nCluster: 미확인\n");
  });
});

describe("빈 칸의 처리", () => {
  it("병력 줄은 미확인으로, 판단 줄은 남은 칸으로", () => {
    const r = render(followup, { ...initialValues(followup), date: "2026-07-13", to: "2026-07-13", asmDate: "2026-07-13", sDate: "2026-07-13" });
    expect(r.text).toContain("Triggers: 미확인");
    expect(r.text).toContain("[ASM CURRENT] (기준일 2026-07-13)\n- 미확인\n---------------------------\n- PRN: 없음");
    expect(r.text).toContain("[INTERVAL] 미확인 ~ 2026-07-13\n- SZ-A: 미확인");
    expect(r.text).toContain("- Change from last visit:\n");
    expect(r.text).not.toContain("Change from last visit: 미확인");
    expect(r.remaining).toContain("Change from last visit");
    expect(r.remaining).toContain("PLAN");
    expect(r.text).not.toContain("[ASM CHANGE]");
    expect(r.text).not.toContain("[ASM HISTORY]");
    expect(r.unknownCount).toBeGreaterThan(10);
  });

  it("묶음 사이에는 빈 줄 둘, 블록 사이에는 하나", () => {
    const fu = render(followup, initialValues(followup)).text;
    expect(fu).toMatch(/[^\n]\n\n\n\[VISIT\]/);
    expect(fu).toMatch(/[^\n]\n\n\[INTERVAL\]/);
    expect(fu).toMatch(/[^\n]\n\n\n\[ASM CURRENT\]/);
    // 약을 바꾸지 않아 [ASM CHANGE]가 빠져도 묶음 경계는 그대로다.
    expect(fu).toMatch(/[^\n]\n\n\[PLAN\]/);
    expect(fu).not.toMatch(/\n{4}/);
    const init = render(initial, initialValues(initial)).text;
    for (const h of ["SEIZURE TYPES", "ASM CURRENT", "COMORBIDITIES", "EXAM", "ASSESSMENT"]) expect(init).toContain(`\n\n\n[${h}]`);
    for (const h of ["CC", "ASM HISTORY", "SOCIAL", "INVESTIGATIONS", "PLAN"]) expect(init).toMatch(new RegExp(`[^\\n]\\n\\n\\[${h}\\]`));
  });

  it("두 양식 모두 빈 값으로 오류 없이 출력된다", () => {
    for (const def of [initial, followup]) {
      const r = render(def, initialValues(def));
      expect(r.text.startsWith("[")).toBe(true);
      expect(r.text).not.toMatch(/\{|\}|\[\[|undefined/);
    }
  });
});

describe("계산", () => {
  it("하루 총량", () => {
    expect(formatDose("1000-0-1000-0")).toBe("1000-0-1000-0 (2000 mg/day)");
    expect(formatDose("0-0-12.5-0")).toBe("0-0-12.5-0 (12.5 mg/day)");
    expect(formatDose("중단")).toBe("중단");
  });
  it("용량 네 칸: 점심·취침은 0으로 시작하고, 빈 칸은 미확인", () => {
    expect(doseParts(undefined)).toEqual(["", "0", "", "0"]);
    expect(doseParts("500-0-750-0")).toEqual(["500", "0", "750", "0"]);
    expect(formatDose("500-0-750-0")).toBe("500-0-750-0 (1250 mg/day)");
    expect(formatDose("100-0--0")).toBe("100-0-미확인-0");
  });
  it("구간의 주 수", () => {
    expect(weeksBetween("2026-04-20", "2026-07-13")).toBe("12");
    expect(weeksBetween("2026-03-09", "2026-04-20")).toBe("6");
    expect(weeksBetween("2026-03", "2026-04-20")).toBe("");
  });
});

describe("발작 없이 안정 블록", () => {
  const only = { ...followup, sections: followup.sections.filter((x) => x.id === "stable") };
  it("첫 줄은 미리 채워 두고, 자유 텍스트는 비우면 출력하지 않는다", () => {
    const r = render(only, initialValues(followup));
    expect(r.text).toBe("[STABLE]\n- 지난 방문 후 발작 없었음.");
    expect(r.unknownCount).toBe(0);
  });
  it("자유 텍스트는 이름표 없이 줄마다 붙는다", () => {
    const r = render(only, { ...initialValues(followup), stNote: "운전 재개 문의\n다음 방문 때 뇌파 예정" });
    expect(r.text).toBe("[STABLE]\n- 지난 방문 후 발작 없었음.\n- 운전 재개 문의\n- 다음 방문 때 뇌파 예정");
  });
});

describe("약 이름 자동 완성", () => {
  it("세 글자부터, 하나로 좁혀지면 성분명 전체를 채운다", () => {
    expect(completeDrug("le")).toBeNull();
    expect(completeDrug("lev")).toBe("levetiracetam");
    expect(completeDrug("LAM")).toBe("lamotrigine");
    expect(completeDrug("val")).toBe("valproate");
  });
  it("여럿이면 공통 글자까지만 채우고 후보를 보여 준다", () => {
    expect(completeDrug("phe")).toBe("phen");
    expect(drugMatches("phe")).toEqual(["phenobarbital", "phenytoin"]);
    expect(completeDrug("clo")).toBeNull();
    expect(drugMatches("clo")).toEqual(["clobazam", "clonazepam"]);
    expect(completeDrug("clon")).toBe("clonazepam");
  });
  it("목록에 없거나 이미 다 친 이름은 건드리지 않는다", () => {
    expect(completeDrug("xyz")).toBeNull();
    expect(completeDrug("levetiracetam")).toBeNull();
  });
});

describe("한글 입력 상태에서 친 약 이름", () => {
  it("두벌식 자판의 같은 자리 영문 소문자로 바꾼다", () => {
    expect(hangulToLatin("ㅣㄷㅍ")).toBe("lev");
    expect(hangulToLatin("ㅣ므")).toBe("lam");
    expect(hangulToLatin("치ㅐㅠㅁㅋ므")).toBe("clobazam");
    expect(hangulToLatin("ㅔㄷㄱ므ㅔㅁㅜ디")).toBe("perampanel");
    expect(hangulToLatin("valproate ER")).toBe("valproate ER");
    expect(completeDrug("ㅣㄷㅍ")).toBe("levetiracetam");
  });
});

describe("날짜 줄여 쓰기", () => {
  const now = "2026-12-13";
  it("6자리·8자리 숫자는 날짜로", () => {
    expect(expandDates("250515", now)).toBe("2025-05-15");
    expect(expandDates("20250515", now)).toBe("2025-05-15");
    expect(expandDates("990315", now)).toBe("1999-03-15");
    expect(expandDates("250323 left anterior temporal sharp waves", now)).toBe("2025-03-23 left anterior temporal sharp waves");
    expect(expandDates("250518, 260629", now)).toBe("2025-05-18, 2026-06-29");
  });
  it("4자리는 칸에 그것만 있을 때 올해 날짜로, 점이나 t는 오늘로", () => {
    expect(expandDates("0515", now)).toBe("2026-05-15");
    expect(expandDates(".", now)).toBe(now);
    expect(expandDates("t", now)).toBe(now);
  });
  it("날짜로 읽을 수 없거나 날짜가 아닌 숫자는 그대로", () => {
    expect(expandDates("2019", now)).toBe("2019");
    expect(expandDates("2019경 (27세)", now)).toBe("2019경 (27세)");
    expect(expandDates("251315", now)).toBe("251315");
    expect(expandDates("250230", now)).toBe("250230");
    expect(expandDates("1000 mg/day", now)).toBe("1000 mg/day");
    expect(expandDates("2025-05-15", now)).toBe("2025-05-15");
    expect(expandDates("010-1234-5678", now)).toBe("010-1234-5678");
  });
});

describe("줄 앞의 \"- \"", () => {
  it("내용 줄에는 붙이고, 헤더·번호 줄·묶음 이름 줄·빈 줄에는 붙이지 않는다", () => {
    expect(bullet("Triggers: 없음")).toBe("- Triggers: 없음");
    expect(bullet("1. lamotrigine 100-0-150-0 (250 mg/day)")).toBe("1. lamotrigine 100-0-150-0 (250 mg/day)");
    expect(bullet("SZ-A")).toBe("SZ-A");
    expect(bullet("SZ-A: 2회 (2026-06-17, 2026-11-25)")).toBe("- SZ-A: 2회 (2026-06-17, 2026-11-25)");
    expect(bullet("")).toBe("");
    expect(bullet("EEG: 정상\nMRI: 정상")).toBe("- EEG: 정상\n- MRI: 정상");
  });
  it("외래 출력: 헤더는 그대로, 약 번호 줄은 그대로", () => {
    const v = { ...initialValues(followup), "asm#": "1", "asm.0.drug": "lamotrigine", "asm.0.dose": "100-0-150-0" };
    const text = render(followup, v).text;
    expect(text).toContain("\n[INTERVAL] ");
    expect(text).toMatch(/\[ASM CURRENT\] \(기준일 \d{4}-\d{2}-\d{2}\)\n1\. lamotrigine 100-0-150-0 \(250 mg\/day\)\n-{27}\n- PRN: 없음\n/);
    expect(text).not.toMatch(/^- \[/m);
  });
});

describe("[ASM CHANGE]", () => {
  const only = { ...followup, sections: followup.sections.filter((x) => x.id === "chg") };
  const base = { ...initialValues(followup), chgDate: "2026-07-13" };
  it("시작과 중단", () => {
    const r = render(only, { ...base, "chg#": "2", "chg.0.cd": "lacosamide", "chg.0.ck": "시작", "chg.0.ca": "50-0-50-0", "chg.0.cr": "SZ-A 지속", "chg.1.cd": "levetiracetam", "chg.1.ck": "중단", "chg.1.cr": "AE (irritability)" });
    expect(r.text).toBe("[ASM CHANGE] 2026-07-13\n- lacosamide 시작 50-0-50-0 (100 mg/day) | reason: SZ-A 지속\n- levetiracetam 중단 | reason: AE (irritability)");
  });
  it("빈 칸은 미확인, 비어 있는 블록은 출력하지 않음", () => {
    const r = render(only, { ...base, "chg.0.cd": "lamotrigine", "chg.0.ca": "150-0-150-0" });
    expect(r.text).toBe("[ASM CHANGE] 2026-07-13\n- lamotrigine 미확인 → 150-0-150-0 (300 mg/day) | reason: 미확인");
    expect(render(only, base).text).toBe("");
  });
});

describe("[ASM HISTORY]", () => {
  const only = { ...followup, sections: followup.sections.filter((x) => x.id === "hist") };
  it("빈 칸은 미확인, 종료를 비우면 stop도 미확인", () => {
    const r = render(only, { ...initialValues(followup), "hist.0.hd": "phenytoin", "hist.0.hmax": "모름" });
    expect(r.text).toBe("[ASM HISTORY] (용량 = 하루 총량)\n- phenytoin | 미확인 ~ 미확인 | max 모름 | effect: 미확인 | AE: 미확인 | stop: 미확인");
  });
});
