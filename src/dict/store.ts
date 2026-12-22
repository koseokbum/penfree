// 사전(약어·간단 템플릿)만 브라우저 localStorage에 저장한다. 기록 본문은 어디에도 저장하지 않는다.
import type { Dict } from "../expand/engine.ts";
import { DEFAULT_DICT } from "./defaults.ts";

// 저장 키는 앱 이름(EzWriting4Dr)을 바꾸기 전 그대로 둔다. 바꾸면 저장해 둔 사전이 사라진다.
export const STORE_KEY = "penfree.dict.v1";

/** 노트패드 위 띠에 두는 간단 템플릿 단추의 수. */
export const QUICK_SLOTS = 6;

/** 간단 템플릿 단추에 올린 간단 템플릿 이름을 칸 수만큼 돌려준다. 빈 칸은 "". */
export function quickOf(d: Dict): string[] {
  return Array.from({ length: QUICK_SLOTS }, (_, i) => d.quick?.[i] ?? "");
}

/** n번 칸(0부터)에 name을 올린다. 이미 그 칸에 있으면 내리고, 다른 칸에 있었으면 그 칸은 비운다. */
export function toggleQuick(d: Dict, n: number, name: string): Dict {
  const cur = quickOf(d);
  const off = cur[n] === name;
  return { ...d, quick: cur.map((x, i) => (i === n ? (off ? "" : name) : x === name ? "" : x)) };
}

/** JSON 값을 사전으로 읽는다. 모양이 틀리면 오류를 던진다. */
export function parseDict(raw: unknown): Dict {
  const o = raw as Partial<Dict> | null;
  if (!o || typeof o !== "object" || !Array.isArray(o.abbrevs) || !Array.isArray(o.snippets)) {
    throw new Error("예약어 사전(JSON) 파일이 아니다 (abbrevs, snippets 배열이 있어야 한다).");
  }
  const str = (x: unknown) => (typeof x === "string" ? x : "");
  const rawQuick: unknown[] = Array.isArray(o.quick) ? o.quick : [];
  const quick = Array.from({ length: QUICK_SLOTS }, (_, i) => str(rawQuick[i]).trim());
  return {
    version: 1,
    abbrevs: o.abbrevs.map((a) => ({ key: str(a?.key).trim(), text: str(a?.text), ...(a?.exact === true ? { exact: true } : {}) })),
    snippets: o.snippets.map((s) => ({ name: str(s?.name).trim(), body: str(s?.body) })),
    ...(quick.some(Boolean) ? { quick } : {}),
  };
}

export function loadDict(): Dict {
  try {
    const s = localStorage.getItem(STORE_KEY);
    if (s) return parseDict(JSON.parse(s));
  } catch {
    // 읽을 수 없으면 기본 사전으로 시작한다.
  }
  return structuredClone(DEFAULT_DICT);
}

export function saveDict(d: Dict): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(d));
}

/** 사전을 JSON 파일로 내려받는다. */
export function exportDict(d: Dict): void {
  const blob = new Blob([JSON.stringify(d, null, 2) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "EzWriting4Dr-dict.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

/**
 * 기본 사전에 있지만 지금 사전에 없는 약어(대소문자 무시)와 간단 템플릿(이름)을 뒤에 덧붙인다.
 * 이미 있는 것은 고친 내용 그대로 둔다. 덧붙인 개수도 돌려준다.
 */
export function mergeDefaults(d: Dict): { dict: Dict; abbrevs: number; snippets: number } {
  const keys = new Set(d.abbrevs.map((a) => a.key.toLowerCase()));
  const names = new Set(d.snippets.map((s) => s.name));
  const abbrevs = DEFAULT_DICT.abbrevs.filter((a) => !keys.has(a.key.toLowerCase()));
  const snippets = DEFAULT_DICT.snippets.filter((s) => !names.has(s.name));
  return {
    dict: { ...d, abbrevs: [...d.abbrevs, ...structuredClone(abbrevs)], snippets: [...d.snippets, ...structuredClone(snippets)] },
    abbrevs: abbrevs.length,
    snippets: snippets.length,
  };
}
