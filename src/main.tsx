import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initRegistry } from "./dict/registry.ts";
import { App } from "./ui/App.tsx";
import { connectDesktop, isDesktop } from "./ui/desktop.ts";
import { applyTheme, loadThemePref } from "./ui/theme.ts";
import { watchZoom } from "./ui/zoom.ts";
import "./ui/styles.css";

void connectDesktop();
watchZoom();
// 첫 화면을 그리기 전에 테마를 정해 밝은 화면이 번쩍이지 않게 한다.
applyTheme(loadThemePref());

const render = () =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
// 데스크톱 앱에서는 폴더의 사전을 확인한 뒤 그린다. 폴더가 오래 응답하지 않아도 앱은 뜨게 한다.
if (isDesktop()) void Promise.race([initRegistry(), new Promise((r) => window.setTimeout(r, 3000))]).then(render);
else render();
