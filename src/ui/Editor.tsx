import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import type { Dict, Edit } from "../expand/engine.ts";
import {
  TRIGGERS,
  applyEdit,
  candidates,
  countFields,
  fillSnippet,
  nextField,
  planExpansion,
  prevField,
  revertEdit,
  tokenBefore,
} from "../expand/engine.ts";
import { today } from "../schema/types.ts";
import { detectLayout } from "../expand/ime.ts";
import type { Layout } from "../expand/ime.ts";
import { copyText } from "./copy.ts";

const AUTO_COPY_KEY = "penfree.autocopy";
/** 입력을 멈춘 뒤 자동 복사까지 기다리는 시간(ms). */
const AUTO_COPY_DELAY = 1000;

/**
 * 자유 기록. 메모장처럼 쓰고, 단어 경계에서 날짜·약어를, Tab에서 스니펫을 푼다.
 * 본문은 이 화면의 state에만 있다. 저장하지 않는다.
 */
export function Editor({ dict, active }: { dict: Dict; active: boolean }) {
  const [text, setText] = useState("");
  const [caret, setCaret] = useState(0);
  const [status, setStatus] = useState("");
  // 자판 표시: 키 입력으로 짐작한 한/영 상태와 Caps Lock.
  const [layout, setLayout] = useState<Layout | null>(null);
  const [caps, setCaps] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  // 방금 한 확장. 바로 Backspace를 누르면 되돌린다.
  const last = useRef<Edit | null>(null);

  useEffect(() => {
    if (active) ref.current?.focus();
  }, [active]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (text.trim()) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [text]);

  // 자동 복사: 입력을 멈추고 잠시 뒤 본문 전체를 클립보드에 넣는다. 켜고 끈 것만 기억한다(본문은 저장하지 않는다).
  const [autoCopy, setAutoCopy] = useState(() => localStorage.getItem(AUTO_COPY_KEY) !== "off");
  const [copiedAt, setCopiedAt] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  useEffect(() => localStorage.setItem(AUTO_COPY_KEY, autoCopy ? "on" : "off"), [autoCopy]);
  useEffect(() => {
    // 빈 본문은 복사하지 않는다. 지운 뒤에도 마지막 본문이 클립보드에 남아 되살릴 수 있다.
    if (!autoCopy || !text.trim()) return;
    const id = window.setTimeout(() => {
      // 브라우저는 창이 앞에 있을 때만 클립보드에 쓰게 한다.
      if (!document.hasFocus()) return;
      navigator.clipboard.writeText(text).then(
        () => {
          setCopiedAt(new Date().toTimeString().slice(0, 8));
          setCopyFailed(false);
        },
        () => setCopyFailed(true),
      );
    }, AUTO_COPY_DELAY);
    return () => window.clearTimeout(id);
  }, [text, autoCopy]);

  const flash = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus((s) => (s === msg ? "" : s)), 6000);
  };

  const { token, start } = tokenBefore(text, caret);
  const cands = useMemo(() => candidates(token, dict), [token, dict]);
  const left = countFields(text);

  /** edit를 적용한다. execCommand로 넣어 브라우저의 Ctrl+Z 기록에 남긴다. */
  const apply = (e: Edit) => {
    const ta = ref.current;
    if (!ta) return;
    ta.focus();
    ta.setSelectionRange(e.from, e.to);
    const ok = document.execCommand("insertText", false, e.insert);
    const place = () => {
      ta.setSelectionRange(e.select[0], e.select[1]);
      setCaret(e.select[1]);
    };
    if (ok) place();
    else {
      // execCommand를 못 쓰는 브라우저: 값을 직접 바꾼다(이때는 Ctrl+Z 기록에 남지 않는다).
      setText(applyEdit(ta.value, e));
      requestAnimationFrame(place);
    }
  };

  const select = (r: [number, number]) => {
    const ta = ref.current!;
    ta.setSelectionRange(r[0], r[1]);
    setCaret(r[1]);
  };

  const pick = (i: number) => {
    const c = cands[i];
    if (!c) return false;
    const body = c.snippet ? fillSnippet(c.insert, today()) : c.insert;
    const f = c.snippet ? nextField(body, 0) : null;
    const sel: [number, number] = f ? [start + f[0], start + f[1]] : [start + body.length, start + body.length];
    const ed: Edit = { from: start, to: caret, insert: body, select: sel, original: token };
    apply(ed);
    last.current = ed;
    return true;
  };

  const copy = async () => {
    await copyText(text);
    flash(
      left
        ? `복사했다. 채우지 않은 칸 «…»이 ${left}개 남아 있다.`
        : "복사했다. EMR에 붙여 넣는다. 이 앱은 기록을 저장하지 않는다.",
    );
  };

  /**
   * 확장을 마친 뒤. 바로 Backspace로 되돌릴 수 있게 기억하고, 날짜·기간이면 Windows 보조 스크립트
   * (windows/penfree-ime.ahk)에 "자판을 한글로" 신호를 보낸다. 웹 페이지는 자판을 바꿀 수 없어서
   * 창 제목에 잠깐 표시(⟦ko:번호⟧)를 붙이고, 스크립트가 그 제목을 보고 한글로 돌린다.
   */
  const koSeq = useRef(0);
  const done = (ed: Edit) => {
    last.current = ed;
    if (!ed.korean) return;
    const n = ++koSeq.current;
    document.title = `penfree ⟦ko:${n}⟧`;
    window.setTimeout(() => {
      if (koSeq.current === n) document.title = "penfree";
    }, 600);
  };

  /** Tab: 스니펫·약어를 풀고, 없으면 다음 «칸», 칸도 없으면 공백 두 개. Shift+Tab은 이전 칸. */
  const runTab = (back: boolean) => {
    const ta = ref.current;
    if (!ta) return;
    const s = ta.selectionStart;
    const en = ta.selectionEnd;
    if (back) {
      const f = prevField(ta.value, s);
      if (f) select(f);
      return;
    }
    const plan = s === en ? planExpansion(ta.value, s, "\t", dict, today()) : null;
    if (plan) {
      apply(plan);
      done(plan);
      return;
    }
    const f = nextField(ta.value, en);
    if (f) select(f);
    else apply({ from: s, to: en, insert: "  ", select: [s + 2, s + 2], original: "" });
  };

  // 한글 조합 중에 누른 Tab. 조합이 끝난 뒤(compositionend 또는 잠시 뒤) 한 번만 처리한다.
  const pendingTab = useRef<"fwd" | "back" | null>(null);
  const flushTab = () => {
    const p = pendingTab.current;
    if (!p) return;
    pendingTab.current = null;
    runTab(p === "back");
  };

  /** 조합이 끝난 뒤 들어간 트리거 글자(스페이스·Enter·구두점)로 커서 앞 단어를 푼다. */
  const expandAfterInput = (trig: string) => {
    const ta = ref.current;
    if (!ta || ta.selectionStart !== ta.selectionEnd) return;
    const c = ta.selectionStart;
    if (ta.value[c - 1] !== trig) return;
    const plan = planExpansion(ta.value, c - 1, trig, dict, today());
    if (!plan) return;
    const ed = { ...plan, to: c };
    apply(ed);
    done(ed);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    const ne = e.nativeEvent;
    setLayout((prev) =>
      detectLayout({ key: e.key, code: e.code, keyCode: e.keyCode, isComposing: ne.isComposing, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey }, prev),
    );
    setCaps(e.getModifierState("CapsLock"));
    // 한글을 조합하는 동안에는 바로 바꾸지 않는다. 스페이스·Enter·구두점은 조합이 끝나고
    // 글자가 들어간 뒤(onChange)에 풀고, Tab은 여기서 막아 두었다가 조합이 끝나면 처리한다.
    if (ne.isComposing || e.keyCode === 229) {
      if (e.key === "Tab" || (e.key === "Process" && e.code === "Tab")) {
        e.preventDefault();
        pendingTab.current = e.shiftKey ? "back" : "fwd";
        window.setTimeout(flushTab, 30);
      }
      return;
    }
    const ta = e.currentTarget;
    const s = ta.selectionStart;
    const en = ta.selectionEnd;
    const collapsed = s === en;
    const mod = e.ctrlKey || e.metaKey;
    const prev = last.current;
    last.current = null;

    if (mod && e.key === "Enter") {
      e.preventDefault();
      void copy();
      return;
    }
    if (e.altKey && /^Digit[1-9]$/.test(e.code)) {
      if (pick(Number(e.code.slice(5)) - 1)) e.preventDefault();
      return;
    }
    if (mod || e.altKey) return;

    // 확장 직후 Backspace: 원래 친 글자로 되돌린다.
    if (e.key === "Backspace" && prev && collapsed && s === prev.select[1] && prev.select[0] === prev.select[1]) {
      if (ta.value.slice(prev.from, prev.from + prev.insert.length) === prev.insert) {
        e.preventDefault();
        apply(revertEdit(prev));
        return;
      }
    }

    if (e.key === "Tab") {
      e.preventDefault();
      runTab(e.shiftKey);
      return;
    }

    // -> 를 → 로.
    if (e.key === ">" && collapsed && ta.value[s - 1] === "-") {
      e.preventDefault();
      apply({ from: s - 1, to: s, insert: "→", select: [s, s], original: "->" });
      return;
    }

    const trig = e.key === "Enter" ? "\n" : e.key;
    if (collapsed && TRIGGERS.has(trig)) {
      const plan = planExpansion(ta.value, s, trig, dict, today());
      if (plan) {
        e.preventDefault();
        apply(plan);
        done(plan);
      }
    }
  };

  return (
    <div className="editor">
      <div className="editor-bar">
        <button type="button" className="primary" onClick={() => void copy()}>
          전체 복사 <kbd>Ctrl+Enter</kbd>
        </button>
        <button
          type="button"
          className="ghost"
          onClick={() => {
            // 묻지 않고 바로 지운다. execCommand로 지워서 Ctrl+Z로 되살릴 수 있다.
            const ta = ref.current;
            if (!ta) return;
            ta.focus();
            ta.select();
            if (!document.execCommand("delete")) setText("");
            setCaret(0);
            last.current = null;
            if (text.trim()) flash("지웠다. 잘못 지웠으면 Ctrl+Z로 되살린다.");
          }}
        >
          지우기
        </button>
        <label className="autocopy" title="입력을 멈추고 1초 뒤 본문 전체를 클립보드에 복사한다. 실수로 창을 닫아도 붙여 넣어 되살릴 수 있다.">
          <input type="checkbox" checked={autoCopy} onChange={(e) => setAutoCopy(e.target.checked)} /> 자동 복사
          {autoCopy && (copyFailed ? <span className="bad"> 실패(창을 눌러 다시 시도)</span> : copiedAt && <span className="dim"> {copiedAt} 복사됨</span>)}
        </label>
        <span className={left ? "fields bad" : "fields"}>채우지 않은 칸 {left}개</span>
        {status && <span className="banner ok inline">{status}</span>}
      </div>
      <div className="editor-body">
        <div className="note-wrap">
        <span
          className={`ime ${layout ?? "unknown"}`}
          title="한/영 상태는 글자 키를 칠 때 짐작한다. 앱을 연 뒤 글자를 한 번 치기 전에는 ?로 보인다."
        >
          {layout === "ko" ? "한" : layout === "en" ? "A" : "?"}
          {caps && layout !== "ko" && <span className="caps">Caps</span>}
        </span>
        <textarea
          ref={ref}
          className="note"
          value={text}
          spellCheck={false}
          placeholder={"현병력, SOAP 경과 기록을 자유롭게 쓴다. 한/영은 바꾸지 않아도 된다.\n한글 상태 그대로: ㅅ → 오늘 · ㅇ → 어제 · ㅈ → 1주 · ㅡ → 1개월 · ㅛ → 1년 (다음에 스페이스)\nㅣㄷㅍ(LEV) → levetiracetam · ;내메(;soap) 다음 Tab → SOAP 틀"}
          onChange={(e) => {
            setText(e.target.value);
            setCaret(e.target.selectionEnd);
            // 영문 상태의 트리거는 onKeyDown에서 막고 풀므로 여기까지 오지 않는다.
            // 한글 조합을 끝내며 들어간 스페이스·Enter·구두점은 여기서 푼다.
            const ie = e.nativeEvent as InputEvent;
            const trig = ie.inputType === "insertLineBreak" ? "\n" : ie.inputType === "insertText" ? ie.data : null;
            if (!ie.isComposing && trig && TRIGGERS.has(trig)) window.setTimeout(() => expandAfterInput(trig), 0);
          }}
          onSelect={(e) => setCaret(e.currentTarget.selectionEnd)}
          onMouseDown={() => (last.current = null)}
          onKeyDown={onKeyDown}
          onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
          onCompositionStart={() => setLayout("ko")}
          onCompositionEnd={() => window.setTimeout(flushTab, 0)}
        />
        </div>
        <aside className="cands">
          <strong>후보</strong>
          {cands.length === 0 ? (
            <div className="dim">약어 앞 두 글자나 ;를 치면 사전의 후보가 뜬다.</div>
          ) : (
            cands.map((c, i) => (
              <button
                key={c.label}
                type="button"
                className="cand"
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => pick(i)}
              >
                <kbd>Alt+{i + 1}</kbd> {c.label}
              </button>
            ))
          )}
        </aside>
      </div>
      <footer className="bottom">
        <div className="who">자유 기록 · 파일로 저장하지 않음 (탭을 닫거나 새로고침하면 사라진다. 자동 복사를 켜 두면 마지막 본문이 클립보드에 남는다)</div>
        <div className="help">
          <strong>키보드</strong>
          <div>스페이스·Enter·, . ; : ) ] 를 치면 앞 단어를 푼다: t → 오늘 · d/dd/ddd → 1·2·3일 전 · d5 → 5일 · m/mm/mmm → 1·2·3개월 · m5 → 5개월 · w/ww/www → 1·2·3주 · w5 → 5주 · y/yy/yyy → 1·2·3년 · y5 → 5년 · 1205 → 올해 12-05 · 261205 → 2026-12-05 · 약어(LEV·lev 모두) → 풀어 쓴 말</div>
          <div>;이름 다음 Tab → 스니펫 · Tab / Shift+Tab 다음·이전 «칸» · 칸이 없으면 Tab은 공백 두 개</div>
          <div>푼 직후 Backspace → 원래 친 글자로 · Ctrl+Z도 된다 · Alt+1~9 후보 넣기 · -&gt; 는 →</div>
          <div>
            <strong>한/영을 바꾸지 않아도 된다.</strong> 한글 상태 그대로 치면 풀리고 자판도 한글로 남는다:{" "}
            <b>ㅅ</b> 오늘 · <b>ㅇ</b>·ㅇㅇ·ㅇㅇㅇ 1·2·3일 전 · ㅇ5 5일 · <b>ㅈ</b>·ㅈㅈ·ㅈ5 1·2·5주 · <b>ㅡ</b>·ㅡㅡ·ㅡ5 1·2·5개월 · <b>ㅛ</b>·ㅛㅛ·ㅛ5 1·2·5년 ·
            약어 ㅣㄷㅍ(LEV) · 스니펫 ;내메(;soap). 영문으로 바꿔 쳤다면 풀린 뒤 한/영을 다시 눌러야 한다. 단, Windows 보조 스크립트(windows/penfree-ime.ahk)를 띄우면 날짜·기간을 푼 뒤 자판이 한글로 돌아간다.
            입력 칸 오른쪽 위에 지금 자판(한 / A)이 보인다.
          </div>
        </div>
      </footer>
    </div>
  );
}
