// 처음 쓰는 사전. 예약어 등록 화면에서 고치면 이 값 대신 브라우저(localStorage)에 저장한 사전을 쓴다.
// 개발자가 브라우저 앱에서 고른 사전(약어 107개, 간단 템플릿 4개)에 ;coma를 더해 기본으로 삼았다. 병원·개인 관례에 맞게 예약어 등록 화면에서 고친다.
// exact: true는 "대소문자 구분": 소문자로 쓰면 영어 낱말·단위와 겹치는 것(cc, ha, age, mg …)이다.
import type { Abbrev, Dict } from "../expand/engine.ts";

const ABBREVS: Abbrev[] = [
  { key: "BRV", text: "brivaracetam" },
  { key: "CBD", text: "cannabidiol" },
  { key: "CBZ", text: "carbamazepine" },
  { key: "CNB", text: "cenobamate" },
  { key: "CLB", text: "clobazam" },
  { key: "CZP", text: "clonazepam" },
  { key: "ESM", text: "ethosuximide" },
  { key: "GBP", text: "gabapentin" },
  { key: "LCM", text: "lacosamide" },
  { key: "LTG", text: "lamotrigine" },
  { key: "LEV", text: "levetiracetam" },
  { key: "OXC", text: "oxcarbazepine" },
  { key: "PB", text: "phenobarbital" },
  { key: "PHT", text: "phenytoin" },
  { key: "PGB", text: "pregabalin" },
  { key: "PRM", text: "primidone" },
  { key: "STP", text: "stiripentol" },
  { key: "TPM", text: "topiramate" },
  { key: "VPA", text: "valproate" },
  { key: "VGB", text: "vigabatrin" },
  { key: "ZNS", text: "zonisamide" },
  { key: "CC", text: "chief complaint", exact: true },
  { key: "PI", text: "present illness", exact: true },
  { key: "Hx", text: "history" },
  { key: "PHx", text: "past history" },
  { key: "PMHx", text: "past medical history" },
  { key: "FHx", text: "family history" },
  { key: "SHx", text: "social history" },
  { key: "ROS", text: "review of systems" },
  { key: "Dx", text: "diagnosis" },
  { key: "DDx", text: "differential diagnosis" },
  { key: "Tx", text: "treatment" },
  { key: "Sx", text: "symptom" },
  { key: "Bx", text: "biopsy" },
  { key: "Fx", text: "fracture" },
  { key: "s/p", text: "status post" },
  { key: "NPO", text: "nothing by mouth" },
  { key: "ADL", text: "activities of daily living" },
  { key: "ADR", text: "adverse drug reaction" },
  { key: "LOC", text: "loss of consciousness" },
  { key: "HA", text: "headache", exact: true },
  { key: "N/V", text: "nausea/vomiting" },
  { key: "CP", text: "chest pain" },
  { key: "LBP", text: "low back pain" },
  { key: "GW", text: "general weakness" },
  { key: "RUQ", text: "right upper quadrant" },
  { key: "RLQ", text: "right lower quadrant" },
  { key: "LUQ", text: "left upper quadrant" },
  { key: "LLQ", text: "left lower quadrant" },
  { key: "HTN", text: "hypertension" },
  { key: "DM", text: "diabetes mellitus" },
  { key: "T2DM", text: "type 2 diabetes mellitus" },
  { key: "CKD", text: "chronic kidney disease" },
  { key: "ESRD", text: "end-stage renal disease" },
  { key: "AKI", text: "acute kidney injury" },
  { key: "CAD", text: "coronary artery disease", exact: true },
  { key: "MI", text: "myocardial infarction" },
  { key: "AMI", text: "acute myocardial infarction" },
  { key: "HF", text: "heart failure" },
  { key: "CHF", text: "congestive heart failure" },
  { key: "COPD", text: "chronic obstructive pulmonary disease" },
  { key: "TB", text: "tuberculosis" },
  { key: "LC", text: "liver cirrhosis" },
  { key: "HCC", text: "hepatocellular carcinoma" },
  { key: "GERD", text: "gastroesophageal reflux disease" },
  { key: "AGE", text: "acute gastroenteritis", exact: true },
  { key: "UTI", text: "urinary tract infection" },
  { key: "URI", text: "upper respiratory infection" },
  { key: "BPH", text: "benign prostatic hyperplasia" },
  { key: "DVT", text: "deep vein thrombosis" },
  { key: "IDA", text: "iron deficiency anemia" },
  { key: "RA", text: "rheumatoid arthritis" },
  { key: "OA", text: "osteoarthritis" },
  { key: "OSA", text: "obstructive sleep apnea" },
  { key: "CVA", text: "cerebrovascular accident" },
  { key: "TIA", text: "transient ischemic attack" },
  { key: "SDH", text: "subdural hematoma" },
  { key: "AD", text: "Alzheimer's disease", exact: true },
  { key: "PD", text: "Parkinson's disease" },
  { key: "MCI", text: "mild cognitive impairment" },
  { key: "ALS", text: "amyotrophic lateral sclerosis" },
  { key: "GBS", text: "Guillain-Barré syndrome" },
  { key: "SE", text: "status epilepticus" },
  { key: "GTCS", text: "generalized tonic-clonic seizure" },
  { key: "ASM", text: "antiseizure medication" },
  { key: "GCS", text: "Glasgow Coma Scale" },
  { key: "NIHSS", text: "NIH Stroke Scale" },
  { key: "mRS", text: "modified Rankin Scale" },
  { key: "DTR", text: "deep tendon reflex" },
  { key: "EOM", text: "extraocular movement" },
  { key: "PLR", text: "pupillary light reflex" },
  { key: "ROM", text: "range of motion" },
  { key: "ESL", text: "eslicarbazepine" },
  { key: "f/u", text: "follow-up" },
  { key: "HD", text: "hospital day" },
  { key: "DOE", text: "dyspnea on exertion", exact: true },
  { key: "DLD", text: "dyslipidemia" },
  { key: "Af", text: "atrial fibrillation" },
  { key: "ICH", text: "intracerebral hemorrhage" },
  { key: "RUF", text: "rufinamide" },
  { key: "POD", text: "postoperative day" },
  { key: "HBV", text: "hepatitis B virus" },
  { key: "HCV", text: "hepatitis C virus" },
  { key: "SLE", text: "systemic lupus erythematosus" },
  { key: "MG", text: "myasthenia gravis", exact: true },
  { key: "MMSE", text: "Mini-Mental State Examination" },
  { key: "lnt", text: "last normal time:" },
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

// 혼수 환자의 신경학적 검사. NEX와 달리 «=값»을 쓰지 않는다. Tab만 쳐서 검사하지 않은 반사가
// 정상으로 남는 일을 막으려고 모두 직접 채우는 칸으로 둔다.
const COMA = `[Neurologic Examination - Coma] ({today} «HH:MM»)
Confounders
  sedatives/opioids : «none|<약물, 마지막 투여 시각>»
  neuromuscular blocker : «none|<약물, 마지막 투여 시각>»
  BT «__» / BP «__/__» / SpO2 «__» / glucose «__»
  intubation : «no|yes»

Consciousness
  M/S : «drowsy|stupor|semicoma|coma»
  GCS : E«1-4» V«1-5|T» M«1-6» (total «__|__T»)
  FOUR score : E«0-4» M«0-4» B«0-4» R«0-4» (total «__/16»)
  response to voice : «none|eye opening|obeys command»
  response to pain (supraorbital/nail bed) : «none|<반응>»

Brainstem reflex
  pupil size (Rt./Lt.) : «__mm/__mm», «isocoric|anisocoric»
  PLR (Rt./Lt.) : «++/++|+/+|-/-»
  eye position : «midline|gaze deviation to Rt.|to Lt.|skew|dysconjugate»
  spontaneous eye movement : «none|roving|ocular bobbing|nystagmus»
  blink to threat (Rt./Lt.) : «+/+|-/-»
  corneal reflex (Rt./Lt.) : «+/+|-/-»
  oculocephalic reflex : «intact|impaired|absent|not done (경추 손상 미배제)»
  vestibulo-ocular reflex (ice water) : «intact|impaired|absent|not done»
  facial grimace to pain : «symmetric|asymmetric (Rt.|Lt.)|absent»
  gag/cough reflex : «+/+|-/-»

Respiration
  pattern : «regular|Cheyne-Stokes|central hyperventilation|apneustic|ataxic|ventilator»
  breathing over ventilator : «yes|no|N/A»

Motor
  spontaneous movement : «none|<부위>»
  response to pain
    Rt. arm «localizing|withdrawal|flexor|extensor|none» / Lt. arm «localizing|withdrawal|flexor|extensor|none»
    Rt. leg «withdrawal|triple flexion|extensor|none» / Lt. leg «withdrawal|triple flexion|extensor|none»
  muscle tone : «normal|flaccid|spastic|rigid»
  abnormal movement : «none|myoclonus|subtle twitching (눈꺼풀·얼굴·손가락)|tonic-clonic»

Reflex
  DTR (Rt./Lt.) : «++/++»
  Babinski (Rt./Lt.) : «-/-|+/+»
  Ankle clonus (Rt./Lt.) : «-/-|+/+»

Meningeal irritation sign
  neck stiffness : «-|+|not done (경추 손상 미배제)»

Impression : «structural|toxic-metabolic|r/o NCSE|undetermined»`;

export const DEFAULT_DICT: Dict = {
  version: 1,
  abbrevs: ABBREVS,
  snippets: [
    { name: "soap", body: SOAP },
    { name: "hpi", body: HPI },
    { name: "sz", body: SZ },
    { name: "nex", body: NEX },
    { name: "coma", body: COMA },
  ],
};
