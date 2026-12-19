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

// 신경학적 검사 정상 소견. «=값»은 정상값이 든 칸이다. Tab을 치면 그대로 확정하고 다음 칸으로 가며,
// 이상 소견만 그 칸 위에 덮어 쓴다.
const NEX = `[Neurologic Examination]
M/S «=alert»
M/F
  attention : «=intact»
  orientation : time/place/person - «=all intact»
  language : comprehension - «=3 step obey»
                : fluency/repetition/naming/reading/writing - «=all intact»
  memory : immediate/recent/remote - «=all intact»
  «=no agraphesthesia»
  «=no extinction/neglect»
  «=no asomatognosia»
  «=no anosognosia»
  «=no acalculia»
  «=no Rt.-Lt. disorientation»


Cranial nerve exam
  «=isocoric» pupil c PLR(«=++/++») «=2mm,2mm»
  «=no visual field disturbance»
  «=no diplopia»
  «=no EOM limitation, no nystagmus»
  «=no ptosis»
  «=no facial sensory Rt.-Lt. discrepancy»
  «=no facial palsy»
  «=no hearing impairment»
  «=no dysarthria»
  «=no swallowing difficulty»
  «=no asymmetry of palatine elevation»
  «=no uvular deviation»
  «=no SCM/trapezius weakness»
  «=no tongue deviation»

Motor muscle tone «=normal»
  upper limb prox. «=V/V»
                  dist. «=V/V»
  lower limb prox. «=V/V»
                  dist. «=V/V»

Sensory
  pin-prick : «=no Rt.-Lt. discrepancy»
  temperature : «=no Rt.-Lt. discrepancy»
  light touch : «=no Rt.-Lt. discrepancy»
  vibration : «=no Rt.-Lt. discrepancy»
  position : «=intact»

DTR
  Biceps(«=++/++»)
  Brachioradialis(«=++/++»)
  Triceps(«=++/++»)
  Knee(«=++/++»)
  Ankle(«=++/++»)

Pathologic reflex
  Babinski («=-/-»)
  Hoffmann («=-/-»)
  Ankle clonus («=-/-»)

Cerebellum function test
  FTN test : «=no dysmetria»
  HTS test : «=no dysmetria»
  «=no truncal ataxia»
  Romberg («=-»)
  gait : «=no ataxia»

  tandem gait : «=no ataxia»

«=No frontal releasing signs»

Meningeal irritation sign :
No neck stiffness («=-»)
Brudzinski's sign («=-»)
Kernig's sign («=-»)`;

export const DEFAULT_DICT: Dict = {
  version: 1,
  abbrevs: ASM.map(([key, text]) => ({ key, text })),
  snippets: [
    { name: "soap", body: SOAP },
    { name: "hpi", body: HPI },
    { name: "sz", body: SZ },
    { name: "nex", body: NEX },
  ],
};
