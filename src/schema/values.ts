import { hangulToLatin } from "../ui/hangul.ts";
// 한 번 클릭으로 넣는 값 목록. 책 부록 A의 "값 목록"과 8장의 분류명을 따른다.

export const SZ_CLASS = [
  "focal preserved consciousness seizure",
  "focal impaired consciousness seizure",
  "focal to bilateral tonic-clonic seizure",
  "generalized tonic-clonic seizure",
  "typical absence seizure",
  "generalized myoclonic seizure",
  "unclassified seizure",
].join(";");
export const AWARE = "preserved;impaired;모름";
export const YN = "없음;있음;모름";
export const SOURCE = "환자;목격자(배우자);목격자(부모);환자 + 목격자(배우자);영상;외부 기록;의료진 관찰";
export const EFFECT = "seizure-free;>50% reduction;<50% reduction;no change;worse;모름;평가 전";
export const STOP = "-;inefficacy;AE;seizure-free taper;pregnancy;interaction;cost/access;patient choice;모름";
export const DR = "해당;해당 아님;판단 보류";

/**
 * 약 이름 칸의 자동 완성 목록. 항발작약과 발작 구조에 쓰는 약의 성분명(영문 소문자).
 * 책의 표기를 따라 valproic acid·divalproex 대신 valproate를 쓴다. 목록에 없는 약은 그냥 끝까지 치면 된다.
 */
export const ASM_NAMES = [
  "acetazolamide",
  "brivaracetam",
  "cannabidiol",
  "carbamazepine",
  "cenobamate",
  "clobazam",
  "clonazepam",
  "diazepam",
  "eslicarbazepine",
  "ethosuximide",
  "everolimus",
  "felbamate",
  "fenfluramine",
  "gabapentin",
  "ganaxolone",
  "lacosamide",
  "lamotrigine",
  "levetiracetam",
  "lorazepam",
  "midazolam",
  "oxcarbazepine",
  "perampanel",
  "phenobarbital",
  "phenytoin",
  "pregabalin",
  "primidone",
  "rufinamide",
  "stiripentol",
  "sulthiame",
  "tiagabine",
  "topiramate",
  "valproate",
  "vigabatrin",
  "zonisamide",
];

/** 자동 완성을 시작하는 글자 수 */
export const COMPLETE_MIN = 3;

/** 앞 글자로 시작하는 약 이름. 대소문자를 가리지 않고, COMPLETE_MIN 글자보다 짧으면 빈 목록. */
export function drugMatches(typed: string): string[] {
  const t = hangulToLatin(typed).trim().toLowerCase();
  if (t.length < COMPLETE_MIN) return [];
  return ASM_NAMES.filter((n) => n.startsWith(t) && n !== t);
}

/**
 * Tab·→로 채울 값. 하나로 좁혀지면 그 이름, 여럿이면 공통으로 이어지는 글자까지(clo -> clo, phe -> phen).
 * 더 채울 것이 없으면 null.
 */
export function completeDrug(typed: string): string | null {
  const t = hangulToLatin(typed).trim().toLowerCase();
  const m = drugMatches(t);
  if (m.length === 0) return null;
  if (m.length === 1) return m[0];
  let p = m[0];
  for (const x of m) while (!x.startsWith(p)) p = p.slice(0, -1);
  return p.length > t.length ? p : null;
}
