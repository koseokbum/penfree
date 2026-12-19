// 화면 테마(라이트·다크). 고른 값은 이 브라우저(localStorage)에 저장한다.
// 아직 고른 적이 없으면(또는 예전에 "시스템"을 골랐으면) 처음 열 때의 Windows·macOS 밝기 설정으로 시작한다.
// 실제 색은 styles.css의 변수가 정하고, 여기서는 <html data-theme="light|dark">만 붙인다.

export type ThemePref = "light" | "dark";
export const THEME_KEY = "penfree.theme";

export function loadThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === "light" || v === "dark") return v;
  } catch {
    // 읽을 수 없으면 시스템 설정으로 시작한다.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function saveThemePref(p: ThemePref): void {
  try {
    localStorage.setItem(THEME_KEY, p);
  } catch {
    // 저장하지 못해도 이번에 보이는 테마는 바뀐다.
  }
}

/** 고른 테마를 화면에 적용한다. */
export function applyTheme(p: ThemePref): void {
  document.documentElement.dataset.theme = p;
}
