// Tauri 데스크톱 앱으로 띄웠을 때만 쓰는 연결. 브라우저에서는 아무것도 하지 않는다.
//
// 브라우저는 document.title을 창 제목에 그대로 보여 주지만 Tauri 창은 그러지 않는다.
// Windows 한글 전환 스크립트(windows/penfree-ime.ahk)는 창 제목의 ⟦ko:번호⟧ 신호를 보고
// 움직이므로, 데스크톱 앱에서는 document.title이 바뀔 때마다 창 제목에도 옮겨 적는다.

/** Tauri 창 안에서 돌고 있으면 true. */
export function isDesktop(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

/** macOS에서 돌고 있으면 true. 확대·축소 같은 단축키 안내를 Cmd로 보여 줄 때 쓴다. */
export function isMac(): boolean {
  return /Mac/i.test(navigator.platform || navigator.userAgent);
}

export async function connectDesktop(): Promise<void> {
  if (!isDesktop()) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const win = getCurrentWindow();
  const sync = () => void win.setTitle(document.title).catch(() => {});
  const title = document.querySelector("title");
  if (title) new MutationObserver(sync).observe(title, { childList: true, characterData: true, subtree: true });
  sync();
}
