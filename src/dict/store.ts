// 사전(약어·간단 템플릿)만 브라우저 localStorage에 저장한다. 기록 본문은 어디에도 저장하지 않는다.
import type { Dict } from "../expand/engine.ts";
import { downloadText } from "../download.ts";
import { DEFAULT_DICT } from "./defaults.ts";

// 저장 키는 앱 이름을 바꾸기 전(penfree) 그대로 둔다. 바꾸면 저장해 둔 사전이 사라진다.
export const STORE_KEY = "penfree.dict.v1";

/** 노트패드 위 띠에 두는 간단 템플릿 단추의 수. */
export const QUICK_SLOTS = 6;

/**
 * 노트패드 아래 "항상 보임" 자리. 왼쪽과 오른쪽에 탭이 둘씩 있다.
 * 저장 순서는 1번 탭의 왼쪽·오른쪽 다음에 2번 탭의 왼쪽·오른쪽이다. 탭이 없던 때의 [왼쪽, 오른쪽]이 1번 탭으로 그대로 읽힌다.
 */
export const PINNED_LABELS = ["왼쪽1번", "오른쪽1번", "왼쪽2번", "오른쪽2번"];
export const PINNED_SLOTS = PINNED_LABELS.length;
/** 고르는 단추를 늘어놓는 순서: 왼쪽1, 왼쪽2, 오른쪽1, 오른쪽2. */
export const PINNED_ORDER = [0, 2, 1, 3];

/** 간단 템플릿 단추에 올린 간단 템플릿 이름을 칸 수만큼 돌려준다. 빈 칸은 "". */
export function quickOf(d: Dict): string[] {
  return Array.from({ length: QUICK_SLOTS }, (_, i) => d.quick?.[i] ?? "");
}

/** n번 칸(0부터)에 name을 올린다. 이미 그 칸에 있으면 내리고, 다른 칸에 있었으면 그 칸은 비운다. */
export function toggleQuick(d: Dict, n: number, name: string): Dict {
  return { ...d, quick: toggleSlot(quickOf(d), n, name) };
}

function toggleSlot(cur: string[], n: number, name: string): string[] {
  const off = cur[n] === name;
  return cur.map((x, i) => (i === n ? (off ? "" : name) : x === name ? "" : x));
}

/** "항상 보임" 칸에 띄울 간단 템플릿 이름을 PINNED_LABELS 순서로 돌려준다. 빈 칸은 "". */
export function pinnedOf(d: Dict): string[] {
  return Array.from({ length: PINNED_SLOTS }, (_, i) => d.pinned?.[i] ?? "");
}

/** "항상 보임" n번 자리(PINNED_LABELS 순서)에 name을 띄우거나 내린다. 규칙은 toggleQuick과 같다. */
export function togglePinned(d: Dict, n: number, name: string): Dict {
  return { ...d, pinned: toggleSlot(pinnedOf(d), n, name) };
}

/** 단추와 "항상 보임" 칸에 올린 이름 old를 val로 바꾼다. 간단 템플릿의 이름을 바꾸거나("": 지울 때) 쓴다. */
export function replaceSlotName(d: Dict, old: string, val: string): Dict {
  const swap = (a: string[]) => a.map((x) => (x === old ? val : x));
  return { ...d, ...(d.quick ? { quick: swap(d.quick) } : {}), ...(d.pinned ? { pinned: swap(d.pinned) } : {}) };
}

/** JSON 값을 사전으로 읽는다. 모양이 틀리면 오류를 던진다. */
export function parseDict(raw: unknown): Dict {
  const o = raw as Partial<Dict> | null;
  if (!o || typeof o !== "object" || !Array.isArray(o.abbrevs) || !Array.isArray(o.snippets)) {
    throw new Error("예약어 사전(JSON) 파일이 아니다 (abbrevs, snippets 배열이 있어야 한다).");
  }
  const str = (x: unknown) => (typeof x === "string" ? x : "");
  const slots = (raw: unknown, length: number) => {
    const a: unknown[] = Array.isArray(raw) ? raw : [];
    return Array.from({ length }, (_, i) => str(a[i]).trim());
  };
  const quick = slots(o.quick, QUICK_SLOTS);
  const pinned = slots(o.pinned, PINNED_SLOTS);
  return {
    version: 1,
    abbrevs: o.abbrevs.map((a) => ({ key: str(a?.key).trim(), text: str(a?.text), ...(a?.exact === true ? { exact: true } : {}) })),
    snippets: o.snippets.map((s) => ({ name: str(s?.name).trim(), body: str(s?.body) })),
    ...(quick.some(Boolean) ? { quick } : {}),
    ...(pinned.some(Boolean) ? { pinned } : {}),
  };
}

/** 저장해 둔 사전. 없거나 읽을 수 없으면 null. */
export function readStoredDict(): Dict | null {
  try {
    const s = localStorage.getItem(STORE_KEY);
    return s ? parseDict(JSON.parse(s)) : null;
  } catch {
    return null;
  }
}

/** 저장해 둔 사전. 없으면 기본 사전으로 시작한다. */
export function loadDict(): Dict {
  return readStoredDict() ?? structuredClone(DEFAULT_DICT);
}

export function saveDict(d: Dict): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(d));
}

/** 파일에 쓰는 사전(JSON)의 글. */
export const dictJson = (d: Dict) => JSON.stringify(d, null, 2) + "\n";

/** 사전을 JSON 파일로 내려받는다. */
export function exportDict(d: Dict): void {
  downloadText("EasyTypewriterForVincent-dict.json", dictJson(d), "application/json");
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
