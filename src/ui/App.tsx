import { useEffect, useState } from "react";
import type { Dict } from "../expand/engine.ts";
import { saveToRegistry } from "../dict/registry.ts";
import { loadDict, saveDict } from "../dict/store.ts";
import { Calc } from "./Calc.tsx";
import { DateCalc } from "./DateCalc.tsx";
import { DictEditor } from "./DictEditor.tsx";
import { Editor } from "./Editor.tsx";
import { Help } from "./Help.tsx";
import type { ThemePref } from "./theme.ts";
import { applyTheme, loadThemePref, saveThemePref } from "./theme.ts";

const THEMES: [ThemePref, string][] = [
  ["dark", "다크"],
  ["light", "라이트"],
];

type Mode = "free" | "dict" | "help";
const MODES: [Mode, string][] = [
  ["free", "노트패드"],
  ["dict", "예약어 등록"],
  ["help", "사용법"],
];

/** EasyTypewriter for Vincent: 노트패드, 예약어 등록, 사용법. 화면은 늘 붙어 있고 보이는 것만 바뀐다(입력이 남는다). */
export function App() {
  const [mode, setMode] = useState<Mode>("free");
  const [dict, setDict] = useState<Dict>(loadDict);
  const [theme, setTheme] = useState<ThemePref>(loadThemePref);

  useEffect(() => saveDict(dict), [dict]);
  useEffect(() => {
    applyTheme(theme);
    saveThemePref(theme);
  }, [theme]);
  // Alt+H: 어느 화면에서든 첫 화면(노트패드)으로. 한글 상태여도 같은 자리 키(code)로 본다.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== "KeyH") return;
      e.preventDefault();
      setMode("free");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <nav className="modebar">
        <button type="button" className="logo" title="노트패드로 (Alt+H)" onClick={() => setMode("free")}>
          EasyTypewriter for Vincent
        </button>
        {MODES.filter(([m]) => m !== "help").map(([m, label]) => (
          <button key={m} type="button" className={m === mode ? "on" : ""} onClick={() => setMode(m)}>
            {label}
          </button>
        ))}
        <DateCalc />
        <Calc />
        <span className="theme" role="group" aria-label="화면 밝기">
          {THEMES.map(([t, label]) => (
            <button key={t} type="button" className={t === theme ? "on" : ""} aria-pressed={t === theme} onClick={() => setTheme(t)}>
              {label}
            </button>
          ))}
        </span>
        {/* 사용법은 자주 누르지 않으므로 맨 오른쪽(밝기 고르기 다음)에 둔다. */}
        <button type="button" className={mode === "help" ? "on" : ""} onClick={() => setMode("help")}>
          사용법
        </button>
      </nav>
      <div hidden={mode !== "free"}>
        <Editor dict={dict} active={mode === "free"} onOpenDict={() => setMode("dict")} />
      </div>
      <div hidden={mode !== "dict"}>
        <DictEditor
          dict={dict}
          onChange={(d) => {
            setDict(d);
            saveToRegistry(d);
          }}
        />
      </div>
      <div hidden={mode !== "help"}>
        <Help />
      </div>
    </>
  );
}
