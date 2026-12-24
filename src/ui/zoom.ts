// 화면을 확대·축소해도 맨 위 메뉴와 노트패드 위 띠는 원래 크기로 남긴다.
// 확대는 브라우저(WebView)가 하므로 웹 페이지는 배율을 바로 알 수 없다. 배율을 알아내 --page-zoom에 적으면
// styles.css의 .modebar와 .editor-bar가 그만큼 거꾸로 줄이거나 키운다.
import { isDesktop } from "./desktop.ts";

/** Chrome·Edge가 쓰는 확대 배율과, 흔한 화면 배율(Windows 설정·레티나). */
const ZOOMS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
const SCALES = [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3, 3.5];

/**
 * 브라우저의 확대 배율을 짐작한다. outer는 확대해도 그대로인 창 너비, inner는 확대하면 줄어드는 화면 너비다.
 * 창 테두리나 옆 패널 때문에 둘의 비율은 조금 어긋나므로, dpr(= 화면 배율 × 확대 배율)이 맞아떨어지는 배율 가운데 가장 가까운 것을 고른다.
 */
export function guessZoom(outer: number, inner: number, dpr: number): number {
  if (!(outer > 0 && inner > 0)) return 1;
  const ratio = outer / inner;
  const fits = ZOOMS.filter((z) => SCALES.some((s) => Math.abs(dpr / (z * s) - 1) < 0.01));
  return (fits.length ? fits : ZOOMS).reduce((a, b) => (Math.abs(b - ratio) < Math.abs(a - ratio) ? b : a));
}

/** 데스크톱 앱은 창의 실제 너비를 물어볼 수 있어 짐작하지 않는다. */
async function desktopZoom(): Promise<number> {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const win = getCurrentWindow();
  const [size, scale] = await Promise.all([win.innerSize(), win.scaleFactor()]);
  const z = size.width / scale / window.innerWidth;
  return Number.isFinite(z) && z > 0 ? Math.round(z * 100) / 100 : 1;
}

/** 확대 배율을 --page-zoom에 적고, 바뀔 때마다(확대하면 resize가 온다) 고친다. */
export function watchZoom(): void {
  let seq = 0;
  const sync = async () => {
    const n = ++seq;
    const z = isDesktop() ? await desktopZoom().catch(() => 1) : guessZoom(window.outerWidth, window.innerWidth, window.devicePixelRatio);
    if (n === seq) document.documentElement.style.setProperty("--page-zoom", String(z));
  };
  window.addEventListener("resize", () => void sync());
  void sync();
}
