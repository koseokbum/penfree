/**
 * EMR에서 복사한 검사 결과지를 한 줄로 줄인다. CBC와 전해질·신기능(BUN/Cr, Na/K), 일반화학(간기능·지질 등), 동맥혈 가스(ABGA)를 읽는다.
 *
 * 결과지 한 줄은 "이름  값  [▲|▼]  단위  정상범위"이고, 칸은 공백 두 칸 이상이나 탭으로 나뉜다.
 * 하위 항목 줄은 앞에 ‥ 나 .. 같은 표시가 붙는다. 이상 표시는 결과지(▲▼, H/L)를 그대로 따르고,
 * 정상범위로 다시 판단하지 않는다.
 */

export interface LabValue {
  value: string;
  /** 결과지의 이상 표시. 높으면 "↑", 낮으면 "↓". */
  flag: "" | "↑" | "↓";
  /** 줄 끝에 날짜와 시간이 있으면 "2026-01-02, 23:05". */
  at?: string;
}

/** 일반화학 항목(BUN/Cr·Na/K/Cl/tCO2 밖). ldlCalc는 결과지가 따로 적는 계산 LDL("LDL-C")이다. */
type ChemKey = "tp" | "alb" | "glu" | "tbil" | "dbil" | "ast" | "alt" | "alp" | "ggt" | "ldh" | "ck" | "amy" | "lipase" | "ua" | "ca" | "p" | "mg" | "crp" | "chol" | "tg" | "hdl" | "ldl" | "ldlCalc";
/** 동맥혈 가스 항목. gasHb는 가스 분석기로 잰 Hb라 CBC의 Hb와 섞지 않는다. */
type GasKey = "ph" | "pco2" | "po2" | "hco3" | "be" | "sao2" | "gasHb";
type Key = "wbc" | "wbcCorrected" | "esr" | "hb" | "plt" | "anc" | "seg" | "bun" | "cr" | "egfr" | "na" | "k" | "cl" | "co2" | ChemKey | GasKey;

/** 결과지 항목 이름 → 키. 앞의 공백과 ‥ 같은 표시를 뗀 이름에 맞춘다. */
const NAMES: [RegExp, Key][] = [
  [/^wbc(\s*count)?$/i, "wbc"],
  [/^corrected\s*wbc(\s*count)?$/i, "wbcCorrected"],
  [/^esr\b/i, "esr"],
  [/^(hemoglobin|hgb|hb)$/i, "hb"],
  [/^(platelets?(\s*count)?|plt)$/i, "plt"],
  [/^anc\b/i, "anc"],
  [/^(seg(\.|mented)?[-\s.]*neutrophils?|neutrophils?|seg\.?)$/i, "seg"],
  [/^(urea\s*nitrogen|bun)$/i, "bun"],
  [/^(creatinine|cr)$/i, "cr"],
  // eGFR은 CKD-EPI만 쓴다. MDRD 줄은 건너뛴다.
  [/^egfr\s*\(?\s*ckd-?epi/i, "egfr"],
  [/^(na|sodium)$/i, "na"],
  [/^(k|potassium)$/i, "k"],
  [/^(cl|chloride)$/i, "cl"],
  [/^(t?co2|total\s*co2|hco3)$/i, "co2"],
  [/^(total\s*protein|t\.?\s*protein|protein)$/i, "tp"],
  [/^(albumin|alb)$/i, "alb"],
  [/^(glucose|glu)(\s*\(.*\))?$/i, "glu"],
  [/^(total\s*bilirubin|t\.?\s*bil(irubin)?)$/i, "tbil"],
  [/^(direct\s*bilirubin|d\.?\s*bil(irubin)?)$/i, "dbil"],
  [/^(ast|s?got)\b/i, "ast"],
  [/^(alt|s?gpt)\b/i, "alt"],
  [/^(alp|alk(aline)?\.?\s*phosphatase)\b/i, "alp"],
  [/^(ggt|[rγɣ]-?gtp?|gamma-?gtp?)\b/i, "ggt"],
  [/^(ldh|ld)$/i, "ldh"],
  [/^(cpk|ck)$/i, "ck"],
  [/^amylase$/i, "amy"],
  [/^lipase$/i, "lipase"],
  [/^uric\s*acid$/i, "ua"],
  [/^(calcium|ca)$/i, "ca"],
  [/^(phosphorus|inorganic\s*p(hosphorus)?|phosphate|p)$/i, "p"],
  [/^(magnesium|mg)$/i, "mg"],
  [/^(hs-?)?crp\b/i, "crp"],
  [/^(total\s*cholesterol|t\.?\s*chol(esterol)?|cholesterol)$/i, "chol"],
  [/^(triglycerides?|tg)$/i, "tg"],
  [/^hdl([-\s]*c(holesterol)?)?$/i, "hdl"],
  [/^ldl[-\s]*cholesterol$/i, "ldl"],
  [/^ldl([-\s]*c)?$/i, "ldlCalc"],
  // 동맥혈 가스. "ABGA-"가 붙은 이름만 읽어 정맥혈 결과를 ABGA로 적지 않는다. O2 Content와 TCO2는 쓰지 않는다.
  [/^abga-\s*ph(\s*\(poct\))?$/i, "ph"],
  [/^abga-\s*pco2(\s*\(poct\))?$/i, "pco2"],
  [/^abga-\s*po2(\s*\(poct\))?$/i, "po2"],
  [/^abga-\s*hco3(\s*\(poct\))?$/i, "hco3"],
  [/^abga-\s*base\s*excess(\s*\(poct\))?$/i, "be"],
  [/^abga-\s*o2\s*sat(\s*\(poct\))?$/i, "sao2"],
  [/^(hemoglobin|hgb|hb)\s*\(poct\)$/i, "gasHb"],
];

/** 값. 음수는 Base Excess에 나온다. */
const NUMBER = /^[<>]?-?\d+(\.\d+)?$/;
const DATE_TIME = /(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})/;
const UP = new Set(["▲", "↑", "H", "h"]);
const DOWN = new Set(["▼", "↓", "L", "l"]);

/** 결과지 한 줄을 이름과 값으로 나눈다. 결과 줄이 아니면 null. */
export function parseLabLine(line: string): { key: Key; result: LabValue } | null {
  const cells = line
    .replace(/^[\s‥·….\-*>]+/u, "")
    .split(/\t+|\s{2,}/)
    .map((c) => c.trim())
    .filter(Boolean);
  if (cells.length < 2) return null;
  const hit = NAMES.find(([re]) => re.test(cells[0]));
  if (!hit || !NUMBER.test(cells[1])) return null;
  const mark = cells[2] ?? "";
  const flag = UP.has(mark) ? "↑" : DOWN.has(mark) ? "↓" : "";
  const at = DATE_TIME.exec(line);
  return { key: hit[1], result: { value: cells[1], flag, ...(at ? { at: `${at[1]}, ${at[2]}` } : {}) } };
}

type Found = Partial<Record<Key, LabValue>>;

function collect(text: string): Found {
  const found: Found = {};
  for (const line of text.split(/\r?\n/)) {
    const r = parseLabLine(line);
    if (r && !found[r.key]) found[r.key] = r.result;
  }
  return found;
}

const show = (x: LabValue, suffix = "") => `${x.value}${suffix}${x.flag}`;

/** 계산한 ANC를 결과지처럼 소수 둘째 자리까지 쓴다. */
function calcAnc(wbc: string, seg: string): string | null {
  const w = Number(wbc);
  const s = Number(seg);
  if (!Number.isFinite(w) || !Number.isFinite(s)) return null;
  return ((w * s) / 100).toFixed(2);
}

/** CBC 한 줄. WBC·Hb·PLT가 모두 있어야 만든다. 유핵적혈구가 있어 WBC 칸이 비면 Corrected WBC를 쓴다. 예: "CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K (ANC 12.14)" */
function cbcLine(f: Found): string | null {
  const { hb, plt, anc, seg } = f;
  const wbc = f.wbc ?? f.wbcCorrected;
  if (!wbc || !hb || !plt) return null;
  let out = `CBC: WBC ${show(wbc)}-Hb ${show(hb)}-PLT ${show(plt, "K")}`;
  const ancValue = anc ? show(anc) : seg ? calcAnc(wbc.value, seg.value) : null;
  if (ancValue) out += ` (ANC ${ancValue})`;
  return out;
}

/** 이름들을 /로, 값들을 /로 묶는다. 예: "Na/K/Cl 140/4.0/102" */
function slashGroup(items: [string, LabValue | undefined][]): string {
  const have = items.filter((i): i is [string, LabValue] => !!i[1]);
  return `${have.map((i) => i[0]).join("/")} ${have.map((i) => show(i[1])).join("/")}`;
}

type Group = [string, ChemKey][];
/** 화학 검사 줄마다 쓰는 순서와 이름. 한 묶음은 /로 묶어 쓴다(AST/ALT 22/9). 이 밖에 Electrolytes 줄 앞에는 신기능·전해질이 온다. */
const LFT: Group[] = [
  [["TP", "tp"], ["Alb", "alb"]],
  [["T.bil", "tbil"], ["D.bil", "dbil"]],
  [["AST", "ast"], ["ALT", "alt"]],
  [["ALP", "alp"]],
  [["GGT", "ggt"]],
];
const MINERALS: Group[] = [[["Ca", "ca"], ["P", "p"], ["Mg", "mg"]]];
const LIPID: Group[] = [[["TC", "chol"]], [["HDL", "hdl"]], [["LDL", "ldl"]], [["TG", "tg"]]];
/** 위 세 줄에 들지 않는 항목. 빠뜨리지 않고 따로 한 줄로 쓴다. */
const OTHERS: Group[] = [
  [["Glu", "glu"]],
  [["LDH", "ldh"]],
  [["CPK", "ck"]],
  [["Amylase", "amy"]],
  [["Lipase", "lipase"]],
  [["UA", "ua"]],
  [["CRP", "crp"]],
];
const CHEM_KEYS = [LFT, MINERALS, LIPID, OTHERS].flat(2).map((i) => i[1]);

/** 묶음마다 있는 항목만 쓴다. 하나도 없는 묶음은 건너뛴다. */
const groupParts = (f: Found, groups: Group[]): string[] =>
  groups.filter((g) => g.some((i) => f[i[1]])).map((g) => slashGroup(g.map((i) => [i[0], f[i[1]]])));

/** BUN/Cr 묶음. Cr이 있으면 CKD-EPI eGFR을 반올림해 괄호로 붙인다. */
function renalPart(f: Found): string {
  let renal = slashGroup([["BUN", f.bun], ["Cr", f.cr]]);
  if (f.cr && f.egfr) renal += ` (eGFR ${Math.round(Number(f.egfr.value))}${f.egfr.flag})`;
  return renal;
}
const lytesPart = (f: Found) => slashGroup([["Na", f.na], ["K", f.k], ["Cl", f.cl], ["tCO2", f.co2]]);

/**
 * 화학 검사. 있는 항목을 LFT, Electrolytes, Lipid profile, Others로 나누어 한 줄씩 쓴다.
 * - 일반화학 항목이 하나라도 있으면 있는 값을 모두 쓴다. 값이 둘 이상이어야 만든다.
 *   예: "LFT: TP/Alb 7.0/4.2, AST/ALT 22/9" / "Electrolytes: BUN/Cr 9.2/0.71 (eGFR 81), Na/K/Cl 137.8/4.4/102.4, Ca/P 9.1/3.5"
 *       "Lipid profile: TC 180, HDL 50, LDL 110, TG 90" / "Others: Glu 92, Amylase 95.0↑"
 * - 신기능·전해질만 있으면 BUN과 Cr이 함께 있거나 Na와 K가 함께 있어야 만든다.
 *   예: "Electrolytes: BUN/Cr 15.2/0.38↓ (eGFR 99), Na/K 150.0/4.2"
 */
function chemLines(found: Found): string[] {
  // LDL은 잰 값(LDL-Cholesterol)을 먼저 쓰고, 없을 때만 계산값(LDL-C)을 쓴다.
  const f: Found = { ...found, ldl: found.ldl ?? found.ldlCalc };
  const chem = CHEM_KEYS.filter((k) => f[k]).length;
  const basic = (["bun", "cr", "na", "k", "cl", "co2"] as const).filter((k) => f[k]).length;
  if (chem > 0 && chem + basic < 2) return [];
  const lytes: string[] = [];
  if (chem > 0 ? f.bun || f.cr : f.bun && f.cr) lytes.push(renalPart(f));
  if (chem > 0 ? f.na || f.k || f.cl || f.co2 : f.na && f.k) lytes.push(lytesPart(f));
  const lines: [string, string[]][] = [
    ["LFT", groupParts(f, LFT)],
    ["Electrolytes", [...lytes, ...groupParts(f, MINERALS)]],
    ["Lipid profile", groupParts(f, LIPID)],
    ["Others", groupParts(f, OTHERS)],
  ];
  return lines.filter(([, parts]) => parts.length).map(([name, parts]) => `${name}: ${parts.join(", ")}`);
}

/**
 * 동맥혈 가스 한 줄. pH와 pCO2가 함께 있어야 만들고, 나머지는 있는 것만 쓴다.
 * 결과지에 날짜와 시간이 있으면 앞에 붙인다. 줄마다 시간이 다를 수 있어 pH 줄의 것을 쓴다.
 * 예: "2026-01-02, 23:05 ABGA: pH 7.412, pCO2 38.0, pO2 120.5, HCO3 23.15, BE -2.6, SaO2 99%, Hb 11.8"
 */
function gasLine(f: Found): string | null {
  if (!f.ph || !f.pco2) return null;
  const items: [string, LabValue | undefined, string?][] = [
    ["pH", f.ph],
    ["pCO2", f.pco2],
    ["pO2", f.po2],
    ["HCO3", f.hco3],
    ["BE", f.be],
    ["SaO2", f.sao2, "%"],
    ["Hb", f.gasHb],
  ];
  const at = f.ph.at ? `${f.ph.at} ` : "";
  return `${at}ABGA: ${items.flatMap(([name, v, suffix]) => (v ? [`${name} ${show(v, suffix)}`] : [])).join(", ")}`;
}

/**
 * 붙여 넣은 글이 검사 결과지면 요약을 돌려준다. 결과지가 아니면 null.
 * CBC·화학 검사·동맥혈 가스가 함께 있으면 차례로 줄을 나누어 쓴다.
 */
export function summarizeLabs(text: string): string | null {
  const f = collect(text);
  const cbc = cbcLine(f);
  const rest = [...chemLines(f), gasLine(f)].filter((l): l is string => !!l);
  if (!cbc && !rest.length) return null;
  // ESR은 CBC 바로 다음 줄에 쓴다. ESR 하나만 붙여 넣은 글은 바꾸지 않는다.
  const lines = [...(cbc ? [cbc] : []), ...(f.esr ? [`ESR ${show(f.esr)}`] : []), ...rest];
  const out = lines.join("\n");
  // 붙여 넣은 글이 줄바꿈으로 끝났으면 요약 뒤에도 줄을 바꾼다.
  return /\n\s*$/.test(text) ? out + "\n" : out;
}

/** CBC 결과지만 본다(전해질 줄은 무시한다). */
export function summarizeCbc(text: string): string | null {
  const l = cbcLine(collect(text));
  return l && /\n\s*$/.test(text) ? l + "\n" : l;
}
