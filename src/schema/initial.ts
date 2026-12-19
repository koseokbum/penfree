import { G, S } from "./types.ts";
import type { RecordDef } from "./types.ts";
import { DR, YN } from "./values.ts";
import { SZ_LINES, asmChange, asmCurrent, histGroup } from "./shared.ts";

const yn = (label: string, key: string) => `${label}: {${key}|있음이면 내용과 출처|없음;모름}`;

export const initial: RecordDef = {
  id: "initial",
  title: "초진",
  sections: [
    S("visit", "[VISIT]", [
      "Date: {date@today}",
      "Type: 초진",
      "Informants: {inf|환자, 동반자(관계)|환자;환자, 배우자;환자, 부모;환자, 자녀}",
      "Referral: {ref|의뢰 기관, 소견서 유무|없음}",
    ]),
    S("cc", "[CC]", ['{cc|"환자의 말" (날짜)}']),
    S("sz", "[SEIZURE TYPES]", [
      G("sz", SZ_LINES, { block: true, addLabel: "발작 유형 추가" }),
      `Screening: myoclonic jerk {scM||${YN}}, absence 의심 증상 {scA||${YN}}, aura만 있는 발작 {scU||${YN}}`,
      "Cluster: {cluster|있음이면 횟수, 시간|없음;모름}",
      "Status epilepticus: {se|있음이면 날짜, 지속 시간, 멈춘 방법|없음;모름}",
    ]),
    S("ev", "[OTHER EVENTS]", ["{ev@multi|없음 또는 EV-A 블록: Impression, Description, Frequency, Source|없음}"]),
    S("first", "[FIRST SEIZURE]", [
      "Date: {fsDate|YYYY-MM-DD 또는 YYYY경 (나이세)}",
      "Type: {fsType|SZ-ID|SZ-A;SZ-B}",
      "Circumstance: {fsCirc}",
      "Evaluation at that time: {fsEval||없음}",
    ]),
    S("risk", "[RISK FACTORS]", [
      yn("Febrile seizure", "rfFeb"),
      yn("CNS infection", "rfCns"),
      yn("Head trauma", "rfTrauma"),
      "Perinatal: {rfPeri||이상 없음;모름}",
      "Development: {rfDev||정상;모름}",
      yn("Family history of epilepsy", "rfFam"),
      yn("Stroke / tumor / dementia", "rfStroke"),
      yn("Alcohol / substance", "rfAlcohol"),
    ]),
    asmCurrent(),
    S("hist", "[ASM HISTORY] (용량 = 하루 총량)", [histGroup({ empty: "미확인" })]),
    S("comor", "[COMORBIDITIES]", ["Psychiatric: {coPsy||없음}", "Cognitive: {coCog||없음}", "Sleep: {coSleep}", "Other medical: {coMed||없음}"]),
    S("othermed", "[OTHER MEDICATIONS]", ["경구 피임약: {ocp||없음}", "기타: {medEtc||없음}"]),
    S("social", "[SOCIAL]", [
      "Handedness: {hand||right;left;ambidextrous}",
      "Occupation: {job}",
      "Driving: {drive||운전하지 않음;운전함}",
      "Living: {living}",
      "Pregnancy plan: {preg||없음}",
    ]),
    S("exam", "[EXAM]", ["Neurological exam: {exNeuro}", "Mental status: {exMental}"]),
    S("inv", "[INVESTIGATIONS]", [
      "EEG: {invEeg|날짜 기관, 종류 N분 (도달한 상태), interictal: 소견. ictal: 소견 (출처: )|미시행}",
      "MRI: {invMri|날짜, 기관, 프로토콜, 소견, 출처|미시행}",
      "Lab: {invLab||미시행}",
      "Genetic test: {invGen||미시행}",
    ]),
    S("assess", "[ASSESSMENT]", [
      "!Diagnosis certainty: {dxc||뇌전증 확실;가능성 높음;불확실;뇌전증 아님}",
      "!Seizure types: {dxsz|SZ-ID + 분류명}",
      "!Epilepsy type: {etype||focal epilepsy;generalized epilepsy;combined generalized and focal epilepsy;unknown}",
      "!Syndrome: {syn|증후군명|미정;해당 없음}",
      "!Etiology: {etio||structural;genetic;infectious;metabolic;immune;unknown}[[ ({etioD|구체적 원인})]]",
      "!Seizure control: {ctrl|seizure-free (마지막 발작 날짜) / uncontrolled (유형별 빈도)|seizure-free;uncontrolled}",
      `!Drug resistance: {dr||${DR}}[[ ({drB|근거})]]`,
      "!Comorbidity: {dxComor||없음}",
      "!Reasoning: {reason}",
    ]),
    S("plan", "[PLAN]", [
      G("plan", ["?{#n}. {label@seed}: {t}"], {
        addLabel: "항목 추가",
        need: "PLAN",
        seed: [{ label: "Investigation" }, { label: "ASM" }, { label: "Education" }, { label: "Referral" }, { label: "Follow-up" }],
      }),
    ]),
    asmChange(),
  ],
  // 방문 / 발작 병력 / 약물 / 배경 / 진찰·검사 / 평가·계획
  groups: [
    ["visit", "cc"],
    ["sz", "ev", "first", "risk"],
    ["asm", "hist"],
    ["comor", "othermed", "social"],
    ["exam", "inv"],
    ["assess", "plan", "chg"],
  ],
  suggest: {
    dxsz: (v) => {
      const n = Number(v["sz#"] ?? 1) || 1;
      const out: string[] = [];
      for (let i = 0; i < n; i++) {
        const c = (v[`sz.${i}.cls`] ?? "").trim();
        if (c) out.push(`SZ-${String.fromCharCode(65 + i)} ${c}`);
      }
      return out.join(", ");
    },
    exNeuro: (v) => `이상 없음 (${v.date ?? ""})`,
    fsDate: (v) => [v["sz.0.first"], v["sz.0.firstAge"] ? `(${v["sz.0.firstAge"]}세)` : ""].filter(Boolean).join(" "),
  },
};
