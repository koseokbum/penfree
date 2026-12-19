import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App.tsx";
import { connectDesktop } from "./ui/desktop.ts";
import { applyTheme, loadThemePref } from "./ui/theme.ts";
import "./ui/styles.css";

void connectDesktop();
// 첫 화면을 그리기 전에 테마를 정해 밝은 화면이 번쩍이지 않게 한다.
applyTheme(loadThemePref());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
