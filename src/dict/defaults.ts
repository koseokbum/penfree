// 처음 쓰는 사전. 사전 화면에서 고치면 이 값 대신 브라우저(localStorage)에 저장한 사전을 쓴다.
// 항발작약 약어는 흔히 쓰는 표기를 골랐다. 병원·저자의 관례에 맞게 사전 화면에서 고친다.
import type { Dict } from "../expand/engine.ts";

const ASM: [string, string][] = [
  ["BRV", "brivaracetam"],
  ["CBD", "cannabidiol"],
  ["CBZ", "carbamazepine"],
  ["CNB", "cenobamate"],
  ["CLB", "clobazam"],
  ["CZP", "clonazepam"],
  ["ESL", "eslicarbazepine"],
  ["ESM", "ethosuximide"],
  ["GBP", "gabapentin"],
  ["LCM", "lacosamide"],
  ["LTG", "lamotrigine"],
  ["LEV", "levetiracetam"],
  ["OXC", "oxcarbazepine"],
  ["PER", "perampanel"],
  ["PB", "phenobarbital"],
  ["PHT", "phenytoin"],
  ["PGB", "pregabalin"],
  ["PRM", "primidone"],
  ["RUF", "rufinamide"],
  ["STP", "stiripentol"],
  ["TPM", "topiramate"],
  ["VPA", "valproate"],
  ["VGB", "vigabatrin"],
  ["ZNS", "zonisamide"],
];

const SOAP = `S: «주관적 호소»
O: «진찰·검사 소견»
A: «평가»
P: «계획»`;

const HPI = `[HPI] ({today})
C.C.: «주 호소»
Onset: «YYYY-MM-DD 또는 YYYY경»
P.I.: «경과를 시간 순서로»
Source: «환자|보호자(<관계>)|외부 기록»`;

// 책 부록 A의 발작 유형 줄(snippets/make_snippets.py의 SZ_FIELDS)을 줄였다.
const SZ = `Classification: «ILAE 2025 분류명»
Semiology: «증상 1 → 증상 2 → postictal»
Awareness: «preserved|impaired|모름» («근거; 출처»)
Duration: «N~N초/분»
Frequency: «N회/기간» («관찰 기간»)
Last: «YYYY-MM-DD»
Triggers: «없음|<유발 요인>»
Source: «환자|목격자(<관계>)|영상|외부 기록|의료진 관찰»`;

export const DEFAULT_DICT: Dict = {
  version: 1,
  abbrevs: ASM.map(([key, text]) => ({ key, text })),
  snippets: [
    { name: "soap", body: SOAP },
    { name: "hpi", body: HPI },
    { name: "sz", body: SZ },
  ],
};
