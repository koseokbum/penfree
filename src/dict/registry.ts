// 데스크톱 앱에서만: 사전을 문서 폴더의 abbr-registry에 파일로도 남긴다(src-tauri/src/registry.rs).
// 앱이 읽고 쓰는 사전은 여전히 localStorage의 것이다. 파일은 백업이고, localStorage가 비었을 때만 거기서 되살린다.
import { useSyncExternalStore } from "react";
import type { Dict } from "../expand/engine.ts";
import { today } from "../expand/dates.ts";
import { isDesktop } from "../ui/desktop.ts";
import { dictJson, loadDict, parseDict, readStoredDict, saveDict } from "./store.ts";

/** 아직 파일에 쓰지 못한 변경이 있으면 "1". 저장하기 전에 앱이 닫혀도 다음에 열 때 마저 쓴다. */
const DIRTY_KEY = "penfree.registry.dirty";
/** 고치기를 멈춘 뒤 파일에 쓰기까지 기다리는 시간(ms). */
const DELAY = 500;

export interface RegistryState {
  /** 폴더 경로. 브라우저 판이면 null. */
  dir: string | null;
  savedAt: string | null;
  error: string | null;
  /** 시작할 때 폴더의 파일에서 사전을 되살렸으면 true. */
  restored: boolean;
}
let state: RegistryState = { dir: null, savedAt: null, error: null, restored: false };
const listeners = new Set<() => void>();
const update = (s: Partial<RegistryState>) => {
  state = { ...state, ...s };
  listeners.forEach((f) => f());
};
export const useRegistry = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => state,
  );

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

let pending: Dict | null = null;
let timer = 0;
let writing = false;
async function flush(): Promise<void> {
  window.clearTimeout(timer);
  if (writing) return;
  writing = true;
  try {
    // 쓰는 동안 또 고쳤으면 마지막 것을 이어서 쓴다. 순서가 뒤바뀌지 않게 한 번에 하나씩만 쓴다.
    while (pending) {
      const d = pending;
      pending = null;
      await call("registry_save", { json: dictJson(d), date: today() });
      if (!pending) localStorage.removeItem(DIRTY_KEY);
    }
    update({ savedAt: new Date().toTimeString().slice(0, 8), error: null });
  } catch (e) {
    update({ error: String(e) });
  } finally {
    writing = false;
  }
}

/** 사전을 고친 뒤 부른다. 잠시 뒤 파일에 쓴다. 브라우저에서는 아무것도 하지 않는다. */
export function saveToRegistry(d: Dict): void {
  if (!isDesktop()) return;
  pending = d;
  localStorage.setItem(DIRTY_KEY, "1");
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void flush(), DELAY);
}

/**
 * 첫 화면을 그리기 전에 부른다. localStorage에 사전이 없으면 파일에서 되살린다(기본 사전이 파일을 덮지 않게).
 * 파일이 아직 없거나 지난번에 못 쓴 변경이 있으면 지금 사전을 쓴다.
 */
export async function initRegistry(): Promise<void> {
  if (!isDesktop()) return;
  try {
    update({ dir: await call<string>("registry_path") });
    const file = await call<string | null>("registry_load");
    if (file !== null && !readStoredDict()) {
      saveDict(parseDict(JSON.parse(file)));
      localStorage.removeItem(DIRTY_KEY);
      update({ restored: true });
    } else if (file === null || localStorage.getItem(DIRTY_KEY)) {
      pending = loadDict();
      void flush();
    }
  } catch (e) {
    update({ error: String(e) });
  }
}

export const openRegistry = () => call<void>("registry_open").catch((e) => update({ error: String(e) }));
