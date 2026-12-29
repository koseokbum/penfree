// 처음 쓰는 사전. 예약어 등록 화면에서 고치면 이 값 대신 브라우저(localStorage)에 저장한 사전을 쓴다.
// 개발자가 브라우저 앱에서 고른 사전(약어 107개, 간단 템플릿 4개)에 ;coma, ;ha, ;syncope를 더해 기본으로 삼았다. 병원·개인 관례에 맞게 예약어 등록 화면에서 고친다.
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

// 두통 문진. 묻지 않은 것이 "없음"으로 남지 않도록 기본값은 모두 "미확인"이다. Tab만 치면 "미확인"으로 확정된다.
const HA = `[두통 문진] ({today})
C.C.: «주 호소»
Onset: «YYYY-MM-DD 또는 YYYY경»
- 시작 양상: «벼락두통(1분 이내 최고조)|급성|아급성|서서히»
- 경과: «처음 겪는 두통|반복성|매일 지속|점차 악화»
- 이전 두통과 차이: «=미확인»

두통 양상
- 위치: «편측(Rt.|Lt.)|양측|전두부|측두부|안와 주위|후두부»
- 양상: «박동성|조이는|찌르는|전기 오는 듯한|기타»
- 강도: NRS «0-10»/10
- 지속 시간: «약을 먹지 않았을 때 N초/분/시간/일»
- 두통 일수: 한 달에 «N»일 (심한 날 «N»일)
- 호발 시간: «=미확인»
- 일상 활동(걷기, 계단)으로 악화: «=미확인»
- 일상생활 지장: «=미확인»

동반 증상
- 구역/구토: «=미확인»
- 빛공포증/소리공포증: «=미확인»
- 전조(시각, 감각, 언어; 지속 시간): «=미확인»
- 두통 쪽 눈물, 충혈, 콧물, 눈꺼풀 처짐: «=미확인»
- 안절부절못함: «=미확인»
- 어지럼: «=미확인»
- 목 통증: «=미확인»

유발/완화 요인
- 유발(수면, 스트레스, 음식, 술, 월경, 날씨): «=미확인»
- 완화(휴식, 수면, 약): «=미확인»

위험 신호
- 벼락두통: «=미확인»
- 발열, 체중 감소 등 전신 증상: «=미확인»
- 의식 변화, 발작, 마비, 감각 이상, 언어 장애: «=미확인»
- 시력 저하, 복시, 박동성 이명: «=미확인»
- 50세 이후 새로 생긴 두통: «=미확인»
- 측두부 압통, 턱 파행: «=미확인»
- 빈도나 양상의 뚜렷한 변화, 점진적 악화: «=미확인»
- 자세에 따른 변화(누울 때/일어설 때): «=미확인»
- 기침, 힘주기, 운동, 성행위로 유발: «=미확인»
- 최근 두부/경부 외상: «=미확인»
- 암, 면역 저하(HIV, 면역억제제): «=미확인»
- 임신/산후: «=미확인»
- 항응고제/항혈소판제: «=미확인»

약물
- 급성기 약: «약 이름, 용량, 효과»
- 급성기 약 복용 일수: 한 달에 «N»일 (단순 진통제 «N»일, 트립탄/복합 진통제/에르고타민/아편유사제 «N»일)
- 예방약(현재/과거, 효과, 부작용): «=미확인»
- 새로 시작한 약(피임약, 혈관확장제 등): «=미확인»

과거력/배경
- 심뇌혈관질환, 고혈압: «=미확인»
- 천식, 신장결석, 녹내장: «=미확인»
- 우울, 불안, 수면 장애(코골이 포함): «=미확인»
- 두통 가족력: «=미확인»
- 임신 계획/수유: «=미확인»
- 카페인, 음주, 흡연: «=미확인»
- 이전 뇌영상 검사: «=미확인»
- 환자가 가장 걱정하는 점: «=미확인»
Source: «환자|보호자(<관계>)|외부 기록»`;

// 실신 문진. HA와 같은 이유로 기본값은 모두 "미확인"이다.
const SYNCOPE = `[실신 문진] ({today})
C.C.: «주 호소»
Onset: «YYYY-MM-DD HH:MM»
- 횟수: «처음|평생 N회, 최근 1년 N회»
- 이전 삽화와 차이: «=미확인»
- 목격자: «없음|있음(<관계>)»

발생 전
- 자세: «서 있음|앉아 있음|누워 있음|일어난 직후(N분 이내)»
- 하던 일: «휴식|운동 중|운동 직후|배뇨/배변|기침|삼킴|식후|기타»
- 유발 상황(통증, 공포, 채혈, 오래 서 있기, 덥고 붐비는 곳): «=미확인»
- 목 돌리기, 목 압박(면도, 조이는 옷깃): «=미확인»
- 탈수, 출혈, 식사 거름, 음주: «=미확인»
- 전조(어지럼, 식은땀, 메스꺼움, 시야 흐려짐, 귀 먹먹함): «=미확인»
- 전조 없이 갑자기 발생: «=미확인»
- 두근거림: «=미확인»
- 기시감, 이상한 냄새, 상복부 불쾌감: «=미확인»

발생 중 (목격자 진술)
- 의식 소실: «완전 소실|부분 소실|소실 없음|모름»
- 의식 소실 시간: «N초/분»
- 쓰러진 모습: «힘없이 축 처짐|뻣뻣하게 넘어감|모름»
- 안색: «창백|청색증|홍조|변화 없음|모름»
- 눈: «뜸|감음|한쪽으로 돌아감|모름»
- 팔다리 움직임(시작 시점, 지속 시간, 양쪽/한쪽): «=미확인»
- 혀 깨묾(옆/끝): «=미확인»
- 소변/대변 실금: «=미확인»
- 호흡, 맥박: «=미확인»

회복기
- 의식 회복: «즉시 또렷함|혼동 N분|모름»
- 회복 후 메스꺼움, 식은땀, 피로: «=미확인»
- 근육통: «=미확인»
- 국소 마비, 언어 장애: «=미확인»
- 외상(두부 포함): «=미확인»

위험 신호
- 운동 중 또는 누운 자세에서 발생: «=미확인»
- 흉통, 호흡 곤란: «=미확인»
- 실신 직전 두근거림: «=미확인»
- 갑작스러운 심한 두통: «=미확인»
- 복통, 등 통증: «=미확인»
- 흑색변, 혈변, 기타 출혈: «=미확인»
- 구조적 심질환, 심부전, 심근경색, 부정맥: «=미확인»
- 급사(40세 이전) 또는 유전성 심질환 가족력: «=미확인»
- 임신 가능성: «=미확인»

과거력/배경
- 심박동기/제세동기: «=미확인»
- 뇌전증, 열성경련, 두부 외상: «=미확인»
- 당뇨병(저혈당 포함), 파킨슨병, 자율신경 장애: «=미확인»
- 약(혈압약, 이뇨제, 질산염, 알파차단제, 항우울제, 항정신병약, QT 연장 약, 인슐린): «=미확인»
- 최근 약 변경: «=미확인»
- 항응고제/항혈소판제: «=미확인»
- 실신/뇌전증 가족력: «=미확인»
- 운전, 직업(고소 작업, 기계 조작): «=미확인»

이미 한 검사
- 누운/선 자세 혈압, 맥박: 누움 «__/__, __» / 1분 «__/__, __» / 3분 «__/__, __»
- 심전도: «=미확인»
- 혈당: «=미확인»
- 그 밖의 검사(심초음파, 홀터, 뇌파, 뇌영상): «=미확인»
Source: «환자|목격자(<관계>)|영상|외부 기록»`;

export const DEFAULT_DICT: Dict = {
  version: 1,
  abbrevs: ABBREVS,
  snippets: [
    { name: "soap", body: SOAP },
    { name: "hpi", body: HPI },
    { name: "sz", body: SZ },
    { name: "nex", body: NEX },
    { name: "coma", body: COMA },
    { name: "ha", body: HA },
    { name: "syncope", body: SYNCOPE },
  ],
};
