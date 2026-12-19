import { useEffect, useState } from "react";
import type { Dict } from "../expand/engine.ts";
import { loadDict, saveDict } from "../dict/store.ts";
import { DictEditor } from "./DictEditor.tsx";
import { Editor } from "./Editor.tsx";
import { FormApp } from "./FormApp.tsx";

type Mode = "free" | "form" | "dict";
const MODES: [Mode, string][] = [
  ["free", "자유 기록"],
  ["form", "양식 (외래·초진)"],
  ["dict", "사전"],
];

/** penfree: 자유 기록, 양식 입력, 사전 편집. 세 화면은 늘 붙어 있고 보이는 것만 바뀐다(입력이 남는다). */
export function App() {
  const [mode, setMode] = useState<Mode>("free");
  const [dict, setDict] = useState<Dict>(loadDict);

  useEffect(() => saveDict(dict), [dict]);

  return (
    <>
      <nav className="modebar">
        <span className="logo">penfree</span>
        {MODES.map(([m, label]) => (
          <button key={m} type="button" className={m === mode ? "on" : ""} onClick={() => setMode(m)}>
            {label}
          </button>
        ))}
      </nav>
      <div hidden={mode !== "free"}>
        <Editor dict={dict} active={mode === "free"} />
      </div>
      <div hidden={mode !== "form"}>
        <FormApp active={mode === "form"} />
      </div>
      <div hidden={mode !== "dict"}>
        <DictEditor dict={dict} onChange={setDict} />
      </div>
    </>
  );
}
