import { useEffect, useState } from "react";
import type { Dict } from "../expand/engine.ts";
import { loadDict, saveDict } from "../dict/store.ts";
import { DictEditor } from "./DictEditor.tsx";
import { Editor } from "./Editor.tsx";
import { Help } from "./Help.tsx";
import type { ThemePref } from "./theme.ts";
import { applyTheme, loadThemePref, saveThemePref } from "./theme.ts";

const THEMES: [ThemePref, string][] = [
  ["light", "라이트"],
  ["dark", "다크"],
];

type Mode = "free" | "dict" | "help";
const MODES: [Mode, string][] = [
  ["free", "노트패드"],
  ["dict", "예약어 등록"],
  ["help", "간단 사용법"],
];

/** EzWriting4Dr: 노트패드, 예약어 등록, 간단 사용법. 화면은 늘 붙어 있고 보이는 것만 바뀐다(입력이 남는다). */
export function App() {
  const [mode, setMode] = useState<Mode>("free");
  const [dict, setDict] = useState<Dict>(loadDict);
  const [theme, setTheme] = useState<ThemePref>(loadThemePref);

  useEffect(() => saveDict(dict), [dict]);
  useEffect(() => {
    applyTheme(theme);
    saveThemePref(theme);
  }, [theme]);

  return (
    <>
      <nav className="modebar">
        <button type="button" className="logo" title="노트패드로" onClick={() => setMode("free")}>
          EzWriting4Dr
        </button>
        {MODES.map(([m, label]) => (
          <button key={m} type="button" className={m === mode ? "on" : ""} onClick={() => setMode(m)}>
            {label}
          </button>
        ))}
        <span className="theme" role="group" aria-label="화면 밝기">
          {THEMES.map(([t, label]) => (
            <button key={t} type="button" className={t === theme ? "on" : ""} aria-pressed={t === theme} onClick={() => setTheme(t)}>
              {label}
            </button>
          ))}
        </span>
      </nav>
      <div hidden={mode !== "free"}>
        <Editor dict={dict} active={mode === "free"} />
      </div>
      <div hidden={mode !== "dict"}>
        <DictEditor dict={dict} onChange={setDict} />
      </div>
      <div hidden={mode !== "help"}>
        <Help />
      </div>
    </>
  );
}
