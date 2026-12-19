// 지금 자판이 한글인지 영문인지 키 입력에서 짐작한다.
// 웹 페이지는 Windows의 한/영 상태를 직접 읽을 수 없다. 그래서 글자 키를 칠 때 브라우저가 넘겨 주는 값으로 본다.
//   Windows Chrome·Edge, 한글 상태: 글자 키의 key가 "Process", keyCode가 229
//   영문 상태: key가 그 영문 글자("a", "L")
//   한/영 키: key "HangulMode"(Windows) 또는 "Lang1" 코드 -> 상태를 뒤집는다
// 그래서 앱을 연 뒤 글자 키를 한 번 치기 전에는 알 수 없다(null).

export type Layout = "ko" | "en";

export interface KeyInfo {
  key: string;
  code: string;
  keyCode: number;
  isComposing: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
}

/** 키 입력 하나로 짐작한 자판. 판단할 수 없는 키(숫자, 스페이스, 화살표 등)면 prev를 그대로 돌려준다. */
export function detectLayout(k: KeyInfo, prev: Layout | null): Layout | null {
  if (k.key === "HangulMode" || k.code === "Lang1") return prev === "ko" ? "en" : prev === "en" ? "ko" : null;
  if (k.ctrlKey || k.altKey || k.metaKey) return prev;
  if (/^[\u3131-\u318e\uac00-\ud7a3]$/.test(k.key)) return "ko";
  if (!k.code.startsWith("Key")) return k.isComposing ? "ko" : prev;
  if (/^[a-zA-Z]$/.test(k.key)) return "en";
  if (k.key === "Process" || k.keyCode === 229 || k.isComposing) return "ko";
  return prev;
}
