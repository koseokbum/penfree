/**
 * EMR에서 복사한 검사 결과지를 한 줄로 줄인다. CBC와 전해질·신기능(BUN/Cr, Na/K), 일반화학(간기능 등)을 읽는다.
 *
 * 결과지 한 줄은 "이름  값  [▲|▼]  단위  정상범위"이고, 칸은 공백 두 칸 이상이나 탭으로 나뉜다.
 * 하위 항목 줄은 앞에 ‥ 나 .. 같은 표시가 붙는다. 이상 표시는 결과지(▲▼, H/L)를 그대로 따르고,
 * 정상범위로 다시 판단하지 않는다.
 */

export interface LabValue {
  value: string;
  /** 결과지의 이상 표시. 높으면 "↑", 낮으면 "↓". */
  flag: "" | "↑" | "↓";
}

/** 일반화학 항목(신기능·전해질 밖). 하나라도 있으면 "Blood chemistry:" 줄로 쓴다. */
type ChemKey = "tp" | "alb" | "glu" | "tbil" | "dbil" | "ast" | "alt" | "alp" | "ggt" | "ldh" | "ck" | "amy" | "lipase" | "ua" | "ca" | "p" | "mg" | "crp";
type Key = "wbc" | "hb" | "plt" | "anc" | "seg" | "bun" | "cr" | "egfr" | "na" | "k" | "cl" | "co2" | ChemKey;

/** 결과지 항목 이름 → 키. 앞의 공백과 ‥ 같은 표시를 뗀 이름에 맞춘다. */
const NAMES: [RegExp, Key][] = [
  [/^wbc(\s*count)?$/i, "wbc"],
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
  [/^(ggt|r-?gtp?|gamma-?gtp?)\b/i, "ggt"],
  [/^(ldh|ld)$/i, "ldh"],
  [/^(cpk|ck)$/i, "ck"],
  [/^amylase$/i, "amy"],
  [/^lipase$/i, "lipase"],
  [/^uric\s*acid$/i, "ua"],
  [/^(calcium|ca)$/i, "ca"],
  [/^(phosphorus|inorganic\s*p(hosphorus)?|phosphate|p)$/i, "p"],
  [/^(magnesium|mg)$/i, "mg"],
  [/^(hs-?)?crp\b/i, "crp"],
];

const NUMBER = /^[<>]?\d+(\.\d+)?$/;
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
  return { key: hit[1], result: { value: cells[1], flag } };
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

/** CBC 한 줄. WBC·Hb·PLT가 모두 있어야 만든다. 예: "CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K (ANC 12.14)" */
function cbcLine(f: Found): string | null {
  const { wbc, hb, plt, anc, seg } = f;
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

/** 일반화학 줄에 쓰는 순서와 이름. 한 묶음은 /로 묶어 쓴다(AST/ALT 22/9). "renal"·"lytes" 자리에 신기능·전해질이 들어간다. */
const CHEM_GROUPS: ([string, ChemKey][] | "renal" | "lytes")[] = [
  [["TP", "tp"], ["Alb", "alb"]],
  [["Glu", "glu"]],
  [["T.bil", "tbil"], ["D.bil", "dbil"]],
  [["AST", "ast"], ["ALT", "alt"]],
  [["ALP", "alp"]],
  [["GGT", "ggt"]],
  [["LDH", "ldh"]],
  [["CPK", "ck"]],
  [["Amylase", "amy"]],
  [["Lipase", "lipase"]],
  [["UA", "ua"]],
  "renal",
  "lytes",
  [["Ca", "ca"], ["P", "p"], ["Mg", "mg"]],
  [["CRP", "crp"]],
];
const CHEM_KEYS = CHEM_GROUPS.flatMap((g) => (typeof g === "string" ? [] : g.map((i) => i[1])));

/** BUN/Cr 묶음. Cr이 있으면 CKD-EPI eGFR을 반올림해 괄호로 붙인다. */
function renalPart(f: Found): string {
  let renal = slashGroup([["BUN", f.bun], ["Cr", f.cr]]);
  if (f.cr && f.egfr) renal += ` (eGFR ${Math.round(Number(f.egfr.value))}${f.egfr.flag})`;
  return renal;
}
const lytesPart = (f: Found) => slashGroup([["Na", f.na], ["K", f.k], ["Cl", f.cl], ["tCO2", f.co2]]);

/**
 * 화학 검사 한 줄.
 * - 일반화학 항목(단백·간기능·효소 등)이 하나라도 있으면 있는 항목을 모두 "Blood chemistry:"로 쓴다. 값이 둘 이상이어야 만든다.
 *   예: "Blood chemistry: TP/Alb 7.0/4.2, Glu 92, AST/ALT 22/9, Amylase 95.0↑, BUN/Cr 9.2/0.71 (eGFR 81), Na/K/Cl 137.8/4.4/102.4"
 * - 신기능·전해질만 있으면 "Electrolytes:"로 쓴다. BUN과 Cr이 함께 있거나 Na와 K가 함께 있어야 만든다.
 *   예: "Electrolytes: BUN/Cr 15.2/0.38↓ (eGFR 99), Na/K 150.0/4.2"
 */
function chemLine(f: Found): string | null {
  if (CHEM_KEYS.some((k) => f[k])) {
    const count = [...CHEM_KEYS, "bun", "cr", "na", "k", "cl", "co2"].filter((k) => f[k as Key]).length;
    if (count < 2) return null;
    const parts: string[] = [];
    for (const g of CHEM_GROUPS) {
      if (g === "renal") {
        if (f.bun || f.cr) parts.push(renalPart(f));
      } else if (g === "lytes") {
        if (f.na || f.k || f.cl || f.co2) parts.push(lytesPart(f));
      } else if (g.some((i) => f[i[1]])) {
        parts.push(slashGroup(g.map((i) => [i[0], f[i[1]]])));
      }
    }
    return `Blood chemistry: ${parts.join(", ")}`;
  }
  const parts: string[] = [];
  if (f.bun && f.cr) parts.push(renalPart(f));
  if (f.na && f.k) parts.push(lytesPart(f));
  return parts.length ? `Electrolytes: ${parts.join(", ")}` : null;
}

/**
 * 붙여 넣은 글이 검사 결과지면 요약을 돌려준다. 결과지가 아니면 null.
 * CBC와 전해질이 함께 있으면 두 줄로 쓴다.
 */
export function summarizeLabs(text: string): string | null {
  const f = collect(text);
  const lines = [cbcLine(f), chemLine(f)].filter((l): l is string => !!l);
  if (!lines.length) return null;
  const out = lines.join("\n");
  // 붙여 넣은 글이 줄바꿈으로 끝났으면 요약 뒤에도 줄을 바꾼다.
  return /\n\s*$/.test(text) ? out + "\n" : out;
}

/** CBC 결과지만 본다(전해질 줄은 무시한다). */
export function summarizeCbc(text: string): string | null {
  const l = cbcLine(collect(text));
  return l && /\n\s*$/.test(text) ? l + "\n" : l;
}
