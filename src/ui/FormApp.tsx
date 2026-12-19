import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { render } from "../render/render.ts";
import { RECORDS, recordById } from "../schema/index.ts";
import type { Group, Section, Values } from "../schema/types.ts";
import { HEADER_RE, countKey, groupCount, initialValues, today } from "../schema/types.ts";
import { Form, removeGroupRow } from "./Form.tsx";
import { Home, blockName } from "./Home.tsx";
import type { FormCtx } from "./Form.tsx";

/** 기록 텍스트를 보여 준다. 줄 머리의 블록 헤더만 강조하고 글자는 바꾸지 않는다. */
function ChartText({ text, small }: { text: string; small?: boolean }) {
  return (
    <pre className={small ? "preview small" : "preview"}>
      {text.split("\n").map((line, i) => {
        const head = HEADER_RE.exec(line)?.[0] ?? "";
        return (
          <span key={i}>
            {i > 0 && "\n"}
            {head && <span className="blk-head">{head}</span>}
            {line.slice(head.length)}
          </span>
        );
      })}
    </pre>
  );
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.append(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

// 입력 칸 너비(%)의 처음 값과 범위. 처음 값은 예전 비율 1.25 : 1에 맞춘다.
const DEFAULT_LEFT = 55.5;
const MIN_LEFT = 25;
const MAX_LEFT = 80;
const clampLeft = (p: number) => Math.min(MAX_LEFT, Math.max(MIN_LEFT, p));

/** 양식 모드(외래·초진). epilepsy-charting/app 의 App을 그대로 옮겼다. active가 아니면 단축키를 받지 않는다. */
export function FormApp({ active }: { active: boolean }) {
  // defId가 null이면 아직 기록 종류를 고르지 않았다. 첫 화면(home)에서 종류와 블록을 고른다.
  const [defId, setDefId] = useState<string | null>(null);
  const [stage, setStage] = useState<"home" | "form">("home");
  // 값이 바뀌면 입력 화면의 첫 칸에 커서를 둔다 (Tab을 한 번 누른 상태).
  const [focusTick, setFocusTick] = useState(0);
  const [chosenMap, setChosenMap] = useState<Record<string, string[]>>({});
  const full = recordById(defId ?? "followup");
  // 앱을 열 때마다 양식의 기본 블록(외래는 [STABLE])만 고른 상태에서 시작한다. 고른 것은 이 창을 닫을 때까지만 기억한다.
  const chosen = useMemo(() => chosenMap[full.id] ?? full.defaultBlocks ?? [], [chosenMap, full]);
  // 입력 화면과 출력에는 고른 블록만 쓴다.
  const def = useMemo(() => ({ ...full, sections: full.sections.filter((x) => chosen.includes(x.id)) }), [full, chosen]);
  // 지금 입력값이 어느 양식의 것인지. 종류를 바꾸면 빈 양식에서 시작한다.
  const [valuesFor, setValuesFor] = useState<string | null>(null);
  const [values, setValues] = useState<Values>({});
  const [focusKey, setFocus] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState("");
  // 입력(왼쪽) 칸이 차지하는 너비(%). 창을 닫거나 새로고침할 때까지만 기억한다.
  const [leftPct, setLeftPct] = useState(DEFAULT_LEFT);
  const [dragging, setDragging] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const startDrag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const main = mainRef.current;
    if (!main || e.button !== 0) return;
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    setDragging(true);
    document.body.classList.add("resizing");
    const move = (ev: PointerEvent) => {
      const box = main.getBoundingClientRect();
      const cs = getComputedStyle(main);
      const left = box.left + parseFloat(cs.paddingLeft);
      const width = box.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (width > 0) setLeftPct(clampLeft(((ev.clientX - left - 8) / width) * 100));
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      document.body.classList.remove("resizing");
      setDragging(false);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }, []);

  const result = useMemo(() => render(def, values), [def, values]);
  const flash = useCallback((msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus((s) => (s === msg ? "" : s)), 6000);
  }, []);

  // 입력 화면에 들어가거나 새 기록을 시작하면 첫 입력 칸에 바로 커서를 둔다.
  useEffect(() => {
    if (stage !== "form" || !active) return;
    const id = requestAnimationFrame(() => {
      document.querySelector<HTMLTextAreaElement>("textarea[data-slot]:not(.seed)")?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [stage, focusTick, active]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /** 새 기록을 시작한다. 이 앱은 아무것도 저장하지 않으므로 빈 양식에서 다시 시작한다. */
  const startNew = (id: string) => {
    setValues(initialValues(recordById(id)));
    setValuesFor(id);
    setDirty(false);
    setFocus(null);
    setFocusTick((n) => n + 1);
  };

  /** 첫 화면으로 돌아간다. 같은 종류로 다시 시작하면 입력값은 그대로 남는다. */
  const goHome = () => {
    setStage("home");
    setStatus("");
  };

  /** 외래·초진을 고르면 묻지 않고 지금까지의 입력을 버린다. "입력 시작"에서 빈 양식으로 시작한다. */
  const pickType = (id: string) => {
    setDefId(id);
    setValuesFor(null);
    setDirty(false);
  };

  const setChosen = (ids: string[]) => {
    setChosenMap({ ...chosenMap, [full.id]: full.sections.map((x) => x.id).filter((x) => ids.includes(x)) });
  };

  const startForm = () => {
    if (!defId) return;
    if (valuesFor !== defId) startNew(defId);
    else setFocusTick((n) => n + 1);
    setStage("form");
  };


  const copy = useCallback(async () => {
    await copyText(result.text);
    setDirty(false);
    const left = result.remaining.length ? ` 비어 있는 판단 칸 ${result.remaining.length}개.` : "";
    flash(`복사했다. EMR에 붙여 넣는다.${left} 이 앱은 입력을 저장하지 않는다.`);
  }, [result, flash]);

  // 전역 단축키: Ctrl/Cmd+Enter 복사, Alt+위/아래 섹션 이동.
  const handlers = useRef({ copy, active });
  handlers.current = { copy: active && stage === "form" ? copy : async () => {}, active };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === "Enter") {
        e.preventDefault();
        void handlers.current.copy();
      } else if (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp") && handlers.current.active) {
        e.preventDefault();
        const secs = [...document.querySelectorAll<HTMLElement>("section[data-section]")];
        const cur = secs.findIndex((s) => s.contains(document.activeElement));
        const next = secs[Math.min(Math.max(cur + (e.key === "ArrowDown" ? 1 : -1), 0), secs.length - 1)];
        next?.querySelector<HTMLTextAreaElement>("textarea[data-slot]:not(.seed)")?.focus();
        next?.scrollIntoView({ block: "nearest" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ctx: FormCtx = {
    def,
    values,
    focusKey,
    setFocus,
    setValue: (key, value, section: Section) => {
      setValues((v) => {
        const next = { ...v, [key]: value };
        // [SUMMARY]를 고치면 "최종 수정" 날짜를 오늘로 바꾼다.
        if (section.touchDate && key !== section.touchDate) next[section.touchDate] = today();
        return next;
      });
      setDirty(true);
    },
    addRow: (g: Group) => {
      setValues((v) => ({ ...v, [countKey(g.group)]: String(groupCount(g, v) + 1) }));
      setDirty(true);
    },
    removeRow: (g: Group, i: number) => {
      setValues((v) => removeGroupRow(v, g, i));
      setDirty(true);
    },
    removeSection: (s: Section) => {
      setChosen(chosen.filter((x) => x !== s.id));
      flash(`${blockName(s)} 블록을 뺐다. "블록 고르기"에서 다시 켜면 입력한 값이 돌아온다.`);
    },
  };

  if (stage === "home" || !defId) {
    return (
      <Home
        def={defId ? full : null}
        chosen={chosen}
        onPickType={pickType}
        onToggle={(id) => setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])}
        onSetAll={(on) => setChosen(on ? full.sections.map((x) => x.id) : [])}
        onStart={startForm}
      />
    );
  }

  return (
    <div className="app">
      <header className="top">
        <button type="button" className="brand" title="첫 화면으로" onClick={goHome}>
          뇌전증 기록 입력
        </button>
        <nav className="tabs">
          {RECORDS.map((r) => (
            <button key={r.id} type="button" className={r.id === defId ? "on" : ""} onClick={() => {
                if (r.id === defId) return;
                setDefId(r.id);
                startNew(r.id);
              }}>
              {r.title}
            </button>
          ))}
          <button type="button" className="ghost" onClick={goHome}>
            블록 고르기
          </button>
        </nav>
      </header>

      {status && <div className="banner ok">{status}</div>}

      <main ref={mainRef} style={{ "--left": `${leftPct}%` } as CSSProperties}>
        <div className="left">
          <Form ctx={ctx} />
        </div>

        <div
          className={dragging ? "splitter drag" : "splitter"}
          role="separator"
          aria-orientation="vertical"
          aria-label="입력과 출력 사이 너비 조절"
          aria-valuemin={MIN_LEFT}
          aria-valuemax={MAX_LEFT}
          aria-valuenow={Math.round(leftPct)}
          tabIndex={0}
          title="끌어서 너비 조절 · 두 번 누르면 처음 너비"
          onPointerDown={startDrag}
          onDoubleClick={() => setLeftPct(DEFAULT_LEFT)}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 10 : 2;
            if (e.key === "ArrowLeft") setLeftPct((p) => clampLeft(p - step));
            else if (e.key === "ArrowRight") setLeftPct((p) => clampLeft(p + step));
            else if (e.key === "Home") setLeftPct(DEFAULT_LEFT);
            else return;
            e.preventDefault();
          }}
        >
          <span />
        </div>

        <aside className="right">
          <div className="actions">
            <button type="button" className="primary" onClick={() => void copy()}>
              복사 <kbd>Ctrl+Enter</kbd>
            </button>
            <button type="button" className="ghost" onClick={() => startNew(defId)}>
              새 기록
            </button>
          </div>
          <div className="counts">
            <span className={result.remaining.length ? "bad" : "good"}>판단 칸 {result.remaining.length}개 비어 있음</span>
            <span>미확인 {result.unknownCount}칸</span>
          </div>
          {result.remaining.length > 0 && <div className="remaining">{result.remaining.join(" · ")}</div>}
          <ChartText text={result.text} />
          {def.extras?.map((x) => {
            const text = x.text(values);
            return (
              <div className="extra" key={x.title}>
                <div className="extra-head">
                  <strong>{x.title}</strong>
                  <button type="button" onClick={() => void copyText(text).then(() => flash("한 줄 요약을 복사했다."))}>
                    복사
                  </button>
                </div>
                <ChartText text={text} small />
              </div>
            );
          })}
        </aside>
      </main>

      <footer className="bottom">
        <div className="who">
          {def.title} · 블록 {def.sections.length}/{full.sections.length}개 · 저장하지 않음
        </div>
        <div className="help">
          <strong>키보드</strong>
          <div>Tab / Enter 다음 칸 · Shift+Tab / Shift+Enter 이전 칸</div>
          <div>Alt+1~9 칸 아래에 뜬 값 넣기 · Alt+↑↓ 섹션 이동</div>
          <div>-&gt; 를 치면 → 로 바뀐다 · 여러 줄 칸에서는 Alt+Enter로 다음 칸</div>
          <div>날짜: 250515 → 2025-05-15 · 0515 → 올해 05-15 · . 또는 t → 오늘</div>
          <div>빈 병력 줄은 "미확인"으로 출력된다. 판단 줄은 비워 둔 채로 알린다.</div>
        </div>
      </footer>
    </div>
  );
}
