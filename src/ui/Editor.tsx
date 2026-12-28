import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { ClipboardEvent as ReactClipboardEvent, CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import type { Dict, Edit } from "../expand/engine.ts";
import {
  TRIGGERS,
  acceptDefault,
  deleteLines,
  moveLines,
  applyEdit,
  candidates,
  fillSnippet,
  nextField,
  planExpansion,
  prevField,
  revertEdit,
  tokenBefore,
} from "../expand/engine.ts";
import { today } from "../expand/dates.ts";
import { detectLayout } from "../expand/ime.ts";
import { summarizeLabs } from "../expand/labs.ts";
import { summarizeReports } from "../expand/reports.ts";
import type { Layout } from "../expand/ime.ts";
import { PINNED_LABELS, PINNED_SLOTS, pinnedOf, quickOf } from "../dict/store.ts";
import { copyText } from "./copy.ts";
import { keepCaretVisible, measureRows } from "./caret.ts";
import type { Corner, Dir, Row, Seg } from "../expand/block.ts";
import { blockSegs, blockText, cornerAt, moveCorner, nearest, pasteLines, replaceBlock } from "../expand/block.ts";

const AUTO_COPY_KEY = "penfree.autocopy"; // 저장 키는 앱 이름을 바꾸기 전 그대로 둔다(설정이 사라지지 않게)
/** 창 제목에 쓰는 앱 이름. windows/penfree-ime.ahk가 이 이름 뒤의 ⟦ko:번호⟧ 신호를 본다. */
const APP_NAME = "EasyTypewriter for Vincent";
/** 입력을 멈춘 뒤 자동 복사까지 기다리는 시간(ms). */
const AUTO_COPY_DELAY = 1000;
/** 여는 괄호와 짝이 되는 닫는 괄호. 여는 괄호를 치면 닫는 괄호를 함께 넣는다. */
const PAIRS: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
const CLOSERS = new Set(Object.values(PAIRS));
/** 여는 것과 닫는 것이 같은 따옴표. */
const QUOTES = new Set(["'", '"']);
const WORD_CHAR = /[\p{L}\p{N}]/u;
/** 노트패드 칸 수. EMR 경과기록의 세 칸에 맞춘다. */
const PADS = 3;
/** 아래 "항상 보임"의 두 쪽(왼쪽 4번, 오른쪽 5번). 쪽마다 탭이 둘이고, 탭마다 칸이 하나씩 있다(보이는 것은 쪽마다 하나). */
const SIDES = 2;
/** "항상 보임" 칸 i(PADS부터)의 쪽(0 왼쪽, 1 오른쪽)과 탭(0, 1). 순서는 PINNED_LABELS와 같다. */
const sideOf = (i: number) => (i - PADS) % SIDES;
const tabOf = (i: number) => Math.floor((i - PADS) / SIDES);
/** 화면에 보이는 칸 번호와, 복사 표시 등에 쓰는 이름. */
const padNo = (i: number) => (i < PADS ? i : PADS + sideOf(i)) + 1;
const padName = (i: number) => (i < PADS ? `${i + 1}번 칸` : `${padNo(i)}번 칸(${PINNED_LABELS[i - PADS]})`);
/** "항상 보임" 칸(탭마다 하나)까지 더한 수. 쓰는 법은 위 칸과 같고, 고른 간단 템플릿이 미리 들어 있는 것만 다르다. */
const TOTAL = PADS + PINNED_SLOTS;
/** 새 칸들의 처음 글. */
const initialTexts = (): string[] => Array(TOTAL).fill("");
/** "항상 보임" 칸에 미리 넣을 본문(PINNED_LABELS 순서). 고른 것이 없으면 "". */
const pinnedBodies = (dict: Dict): string[] =>
  pinnedOf(dict).map((name) => {
    const sn = name ? dict.snippets.find((x) => x.name === name) : undefined;
    return sn ? fillSnippet(sn.body, today()) : "";
  });
/** 칸 높이를 끌어서 바꿀 때의 가장 작은 높이(px)와, 바꾼 높이를 기억하는 저장 키. */
const PAD_MIN = 80;
const PAD_HEIGHTS_KEY = "penfree.padheights";
/** 닫아 둔 칸의 번호(0부터)를 기억하는 저장 키. */
const PADS_CLOSED_KEY = "penfree.padsclosed";

/** 열 블록. 네모의 두 모서리(a에서 시작해 h까지)와, 잴 때의 본문·줄·창 크기. */
interface Block {
  pad: number;
  text: string;
  rows: Row[];
  space: number;
  a: Corner;
  h: Corner;
  width: number;
  height: number;
}
const ARROWS: Record<string, Dir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };

/** 저장해 둔 닫힌 칸을 읽는다. 읽을 수 없거나 모두 닫혀 있으면 다 연다. */
function loadOpen(): boolean[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PADS_CLOSED_KEY) ?? "[]");
    if (Array.isArray(v)) {
      const open = Array.from({ length: PADS }, (_, i) => !v.includes(i));
      if (open.some(Boolean)) return open;
    }
  } catch {
    // 읽을 수 없으면 모두 연 채로 시작한다.
  }
  return Array(PADS).fill(true);
}

/**
 * pos 자리에 친 따옴표에 짝을 넣을지. 글자 바로 뒤(patient's, don't, 5")나 글자 바로 앞이면 짝을 넣지 않는다.
 * 빈칸·줄 처음·괄호 뒤처럼 말이 시작되는 자리에서만 넣는다.
 */
function canPairQuote(text: string, pos: number): boolean {
  const before = text[pos - 1];
  const after = text[pos];
  return !(before && WORD_CHAR.test(before)) && !(after && WORD_CHAR.test(after));
}

/** a·b가 빈 괄호나 빈 따옴표의 짝인가 ("()", "''" 등). */
function isEmptyPair(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  return PAIRS[a] === b || (QUOTES.has(a) && a === b);
}

/**
 * 노트패드. 메모장처럼 쓰고, 단어 경계에서 날짜·약어를, Tab에서 간단 템플릿을 푼다.
 * 칸이 세 개다(EMR 경과기록의 세 칸). 쓰지 않는 칸은 닫아 둘 수 있고, 번호는 그대로다. 칸마다 따로 복사한다. 확장·후보·간단 템플릿 단추는 지금 쓰는 칸에서 움직인다.
 * 아래 4·5번 칸("항상 보임", 쪽마다 탭 둘)은 예약어 등록에서 고른 간단 템플릿이 미리 들어 있고, 나머지는 위 칸과 똑같이 쓴다. 고쳐 써도 사전은 바뀌지 않는다.
 * 본문은 이 화면의 state에만 있다. 저장하지 않는다.
 */
export function Editor({ dict, active, onOpenDict }: { dict: Dict; active: boolean; onOpenDict: () => void }) {
  const [texts, setTexts] = useState<string[]>(initialTexts);
  // 지금 쓰는 칸(마지막으로 커서를 둔 칸). 아래 ref는 늘 이 칸의 입력 창을 가리킨다.
  // 열려 있는 칸. 적어도 하나는 열려 있다. 닫은 칸도 화면에서만 감추므로 글과 Ctrl+Z 기록이 남는다.
  const [open, setOpen] = useState<boolean[]>(loadOpen);
  const openCount = open.filter(Boolean).length;
  const [cur, setCur] = useState(() => open.indexOf(true));
  const pads = useRef<(HTMLTextAreaElement | null)[]>([]);
  // 방금 고친 칸과 그 본문. 자동 복사는 이것만 본다(칸을 옮겨 다니기만 해서는 복사하지 않는다).
  const [typed, setTyped] = useState<{ pad: number; text: string } | null>(null);
  const setPadText = (i: number, v: string) => {
    setTexts((prev) => prev.map((x, j) => (j === i ? v : x)));
    setTyped({ pad: i, text: v });
  };
  /** "항상 보임"의 쪽마다 지금 보이는 탭. */
  const [pinTab, setPinTab] = useState<number[]>(() => Array(SIDES).fill(0));
  /** 화면에 보이는 칸인가. 4·5번은 닫지 않지만, 고르지 않은 탭의 칸은 감춘다. */
  const isOpen = (i: number) => (i < PADS ? open[i] : pinTab[sideOf(i)] === tabOf(i));
  // "항상 보임" 칸에 마지막으로 넣은 본문. 칸의 글이 이것과 같으면 아직 손대지 않은 것이다.
  const [filled, setFilled] = useState<string[]>(() => Array(PINNED_SLOTS).fill(""));
  // 고른 간단 템플릿이나 그 본문이 바뀌면 다시 채운다. 이미 고쳐 쓴 칸은 덮지 않는다("처음 내용으로"나 새로 쓰기로 채운다).
  useEffect(() => {
    const next = pinnedBodies(dict);
    if (next.every((b, n) => b === filled[n])) return;
    setTexts((prev) =>
      prev.map((x, i) => {
        const n = i - PADS;
        return n >= 0 && next[n] !== filled[n] && (x === filled[n] || !x.trim()) ? next[n] : x;
      }),
    );
    setFilled(next);
  }, [dict, filled]);
  // 칸 높이(px). null이면 화면 높이에 맞춘 기본 높이(styles.css). 칸 사이 손잡이를 끌면 바뀌고, 이 브라우저에 기억한다.
  const [heights, setHeights] = useState<(number | null)[]>(() => {
    try {
      const v: unknown = JSON.parse(localStorage.getItem(PAD_HEIGHTS_KEY) ?? "null");
      if (Array.isArray(v) && v.length === PADS && v.every((x) => x === null || (typeof x === "number" && x >= PAD_MIN))) return v as (number | null)[];
    } catch {
      // 읽을 수 없으면 기본 높이로 시작한다.
    }
    return Array(PADS).fill(null);
  });
  useEffect(() => {
    if (heights.every((h) => h === null)) localStorage.removeItem(PAD_HEIGHTS_KEY);
    else localStorage.setItem(PAD_HEIGHTS_KEY, JSON.stringify(heights));
  }, [heights]);
  useEffect(() => {
    const closed = open.flatMap((o, i) => (o ? [] : [i]));
    if (closed.length) localStorage.setItem(PADS_CLOSED_KEY, JSON.stringify(closed));
    else localStorage.removeItem(PADS_CLOSED_KEY);
  }, [open]);
  // 다시 연 칸. 화면에 나타난 뒤 커서를 둔다.
  const reopened = useRef<number | null>(null);
  useEffect(() => {
    if (reopened.current === null) return;
    pads.current[reopened.current]?.focus();
    reopened.current = null;
  }, [open, pinTab]);
  /** "항상 보임" 칸 i의 탭을 앞에 내고 커서를 옮긴다. 다른 탭에 쓴 글은 그대로 남는다. */
  const showTab = (i: number) => {
    if (isOpen(i)) {
      pads.current[i]?.focus();
      return;
    }
    reopened.current = i;
    setPinTab(pinTab.map((t, s) => (s === sideOf(i) ? tabOf(i) : t)));
  };
  /** i번 칸을 닫거나 연다. 남은 칸이 화면을 고르게 채우도록 칸 높이는 처음으로 돌린다. */
  const togglePad = (i: number) => {
    if (open[i]) {
      if (openCount === 1) return;
      if (i === cur) {
        // 쓰던 칸을 닫으면 커서를 다음 칸(없으면 앞 칸)으로 옮긴다.
        const next = open.findIndex((o, j) => o && j > i);
        pads.current[next >= 0 ? next : open.lastIndexOf(true, i - 1)]?.focus();
      }
    } else reopened.current = i;
    setOpen(open.map((o, j) => (j === i ? !o : o)));
    setHeights(Array(PADS).fill(null));
  };
  // 끌기 시작한 손잡이 번호, 그 아래에 열린 칸(없으면 -1), 그때의 마우스 높이와 칸 높이(닫힌 칸은 null).
  const drag = useRef<{ i: number; below: number; y: number; start: (number | null)[] } | null>(null);
  const onHandleDown = (i: number, e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault(); // 쓰던 칸의 커서를 빼앗지 않는다
    const start = open.map((o, j) => (o ? (pads.current[j]?.offsetHeight ?? PAD_MIN) : null));
    drag.current = { i, below: open.indexOf(true, i + 1), y: e.clientY, start };
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeights(start);
  };
  /** 칸 사이 손잡이는 위 칸을 키운 만큼 아래 칸을 줄인다(전체 높이는 그대로). 맨 아래 손잡이는 그 위 칸만 바꾼다. */
  const onHandleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const next = [...d.start];
    const dy = e.clientY - d.y;
    const upper = d.start[d.i] ?? PAD_MIN;
    if (d.below >= 0) {
      const lower = d.start[d.below] ?? PAD_MIN;
      const move = Math.max(PAD_MIN - upper, Math.min(lower - PAD_MIN, dy));
      next[d.i] = upper + move;
      next[d.below] = lower - move;
    } else {
      next[d.i] = Math.max(PAD_MIN, upper + dy);
    }
    setHeights(next);
  };
  const text = texts[cur] ?? "";
  const setText = (v: string) => setPadText(cur, v);
  const [caret, setCaret] = useState(0);
  // 자판 표시: 키 입력으로 짐작한 한/영 상태와 Caps Lock.
  const [layout, setLayout] = useState<Layout | null>(null);
  const [caps, setCaps] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  // 방금 한 확장. 바로 Backspace를 누르면 되돌린다.
  const last = useRef<Edit | null>(null);

  useEffect(() => {
    if (active) ref.current?.focus();
  }, [active]);

  // 커서가 입력 창 아래(또는 화면 아래)에 가리지 않게, 키보드로 쓰거나 옮길 때마다 위로 올려 준다.
  // 마우스로 누른 자리는 사용자가 이미 보고 있으므로 화면을 움직이지 않는다.
  const byMouse = useRef(false);
  useEffect(() => {
    const ta = ref.current;
    if (!ta || !active || byMouse.current || document.activeElement !== ta) return;
    const id = requestAnimationFrame(() => keepCaretVisible(ta));
    return () => cancelAnimationFrame(id);
  }, [text, caret, active]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (texts.some((t, i) => t.trim() && t !== filled[i - PADS])) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [texts, filled]);

  // 자동 복사: 입력을 멈추고 잠시 뒤 방금 고친 칸의 본문을 클립보드에 넣는다. 켜고 끈 것만 기억한다(본문은 저장하지 않는다).
  const [autoCopy, setAutoCopy] = useState(() => localStorage.getItem(AUTO_COPY_KEY) !== "off");
  const [copiedAt, setCopiedAt] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  useEffect(() => localStorage.setItem(AUTO_COPY_KEY, autoCopy ? "on" : "off"), [autoCopy]);
  useEffect(() => {
    // 빈 본문은 복사하지 않는다. 지운 뒤에도 마지막 본문이 클립보드에 남아 되살릴 수 있다.
    if (!autoCopy || !typed || !typed.text.trim()) return;
    const id = window.setTimeout(() => {
      // 브라우저는 창이 앞에 있을 때만 클립보드에 쓰게 한다.
      if (!document.hasFocus()) return;
      navigator.clipboard.writeText(typed.text).then(
        () => {
          setCopiedAt(`${padName(typed.pad)} ${new Date().toTimeString().slice(0, 8)}`);
          setCopyFailed(false);
        },
        () => setCopyFailed(true),
      );
    }, AUTO_COPY_DELAY);
    return () => window.clearTimeout(id);
  }, [typed, autoCopy]);

  /** i번 칸(0부터)의 본문을 클립보드에 넣는다. 빈 칸이면 클립보드도 비운다(앞 칸의 글이 잘못 붙지 않게). */
  const copyPad = async (i: number) => {
    const v = pads.current[i]?.value ?? "";
    // 방금 다른 칸을 고쳤어도, 기다리던 자동 복사가 직접 복사한 글을 덮지 않게 한다.
    setTyped(null);
    await copyText(v);
    setCopiedAt(`${padName(i)}${v.trim() ? "" : "(빈 칸)"} ${new Date().toTimeString().slice(0, 8)}`);
    setCopyFailed(false);
  };
  // Ctrl+Alt+1~5(macOS는 Cmd+Option+1~5): 그 번호 칸 복사. 커서가 어디에 있어도 받게 창 전체에서 듣는다.
  // Ctrl+1~5도 받지만, Chrome·Edge의 보통 탭에서는 브라우저가 탭 바꾸기로 먼저 가져가서 여기까지 오지 않는다.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const m = /^Digit([1-9])$/.exec(e.code);
      if (!m || !(e.ctrlKey || e.metaKey) || e.shiftKey) return;
      const no = Number(m[1]) - 1;
      if (no >= PADS + SIDES) return;
      // 4·5번은 지금 보이는 탭의 칸이다.
      const n = no < PADS ? no : no + pinTab[no - PADS] * SIDES;
      e.preventDefault();
      // 닫힌 칸은 복사하지 않는다(보이지 않는 글이나 빈 칸이 클립보드를 덮지 않게).
      if (isOpen(n)) void copyPad(n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, open, pinTab]);

  // 열 블록(Alt+끌기, Alt+Shift+방향키). textarea의 선택으로는 나타낼 수 없어 따로 갖고, 칸 위에 네모를 겹쳐 그린다.
  // 진짜 커서는 움직이는 모서리에 두고, 글이 바뀌면 블록은 저절로 풀린다(blk).
  const [block, setBlockState] = useState<Block | null>(null);
  const blockRef = useRef<Block | null>(null);
  const [blockScroll, setBlockScroll] = useState(0);
  const setBlock = (b: Block | null) => {
    blockRef.current = b;
    setBlockState(b);
  };
  const blk = block && texts[block.pad] === block.text ? block : null;
  /** 지금 잡힌 블록과 줄마다 고른 범위. 잡힌 것이 없거나 그 뒤에 글이 바뀌었으면 null. */
  const liveBlock = (ta: HTMLTextAreaElement): { b: Block; segs: Seg[] } | null => {
    const b = blockRef.current;
    if (!b || pads.current[b.pad] !== ta || ta.value !== b.text) return null;
    return { b, segs: blockSegs(b.rows, b.a, b.h) };
  };
  const startBlock = (i: number, ta: HTMLTextAreaElement): Omit<Block, "a" | "h"> => {
    setBlockScroll(ta.scrollTop);
    return { pad: i, text: ta.value, ...measureRows(ta), width: ta.clientWidth, height: ta.clientHeight };
  };
  /** 블록을 잡고, 진짜 커서를 움직이는 모서리에 둔다. */
  const showBlock = (ta: HTMLTextAreaElement, b: Block) => {
    setBlock(b);
    const p = nearest(b.rows[b.h.row], b.h.x);
    ta.setSelectionRange(p, p);
    setCaret(p);
  };
  useEffect(() => {
    const clear = () => setBlock(null); // 너비가 바뀌면 줄이 다시 접혀 잰 자리가 맞지 않는다
    window.addEventListener("resize", clear);
    return () => window.removeEventListener("resize", clear);
  }, []);
  /** Alt를 누른 채 끌기: 열 블록. */
  const dragBlock = (i: number, ta: HTMLTextAreaElement, x0: number, y0: number) => {
    ta.focus();
    const base = startBlock(i, ta);
    const at = (cx: number, cy: number): Corner => {
      const r = ta.getBoundingClientRect();
      const y = cy - r.top - ta.clientTop + ta.scrollTop;
      const below = base.rows.findIndex((w) => w.top > y);
      const x = cx - r.left - ta.clientLeft;
      return { row: below === -1 ? base.rows.length - 1 : Math.max(0, below - 1), x: Math.max(base.rows[0].stops[0].x, Math.min(base.width, x)) };
    };
    const a = at(x0, y0);
    showBlock(ta, { ...base, a, h: a });
    const move = (e: MouseEvent) => {
      const r = ta.getBoundingClientRect();
      if (e.clientY > r.bottom) ta.scrollTop += 16;
      else if (e.clientY < r.top) ta.scrollTop -= 16;
      if (ta.value === base.text) showBlock(ta, { ...base, a, h: at(e.clientX, e.clientY) });
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      // 끌지 않고 누르기만 했으면 커서만 옮긴 것이다.
      const b = blockRef.current;
      if (b && b.a.row === b.h.row && Math.abs(b.a.x - b.h.x) < 3) setBlock(null);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };

  const { token, start } = tokenBefore(text, caret);
  const cands = useMemo(() => candidates(token, dict), [token, dict]);

  /** edit를 적용한다. execCommand로 넣어 브라우저의 Ctrl+Z 기록에 남긴다. */
  const apply = (e: Edit) => {
    const ta = ref.current;
    if (!ta) return;
    ta.focus();
    ta.setSelectionRange(e.from, e.to);
    const ok = e.insert ? document.execCommand("insertText", false, e.insert) : document.execCommand("delete");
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

  /** 간단 템플릿 단추: 커서 자리(선택한 글이 있으면 그 자리)에 간단 템플릿을 넣고 첫 칸을 선택한다. 바로 Backspace면 되돌린다. */
  const insertSnippet = (name: string) => {
    const ta = ref.current;
    const sn = dict.snippets.find((x) => x.name === name);
    if (!ta || !sn) return;
    const s = ta.selectionStart;
    const en = ta.selectionEnd;
    const body = fillSnippet(sn.body, today());
    const f = nextField(body, 0);
    const sel: [number, number] = f ? [s + f[0], s + f[1]] : [s + body.length, s + body.length];
    const ed: Edit = { from: s, to: en, insert: body, select: sel, original: ta.value.slice(s, en) };
    apply(ed);
    last.current = ed;
  };

  const copy = () => copyPad(cur);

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
    document.title = `${APP_NAME} ⟦ko:${n}⟧`;
    window.setTimeout(() => {
      if (koSeq.current === n) document.title = APP_NAME;
    }, 600);
  };

  /**
   * Tab: 간단 템플릿·약어를 풀고, 없으면 다음 «칸», 칸도 없으면 공백 두 개. Shift+Tab은 이전 칸.
   * 기본값 칸 «=값»이 선택되어 있으면 값을 확정하고 다음 칸으로 간다.
   */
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
    const plan = s === en ? planExpansion(ta.value, s, "\t", dict, today()) : acceptDefault(ta.value, s, en);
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
  // 조합 중에 Tab을 누른 때(ms). Windows 한글 입력기에서는 한 번 눌러도 조합을 끝내는 keydown과 진짜 Tab keydown이
  // 잇따라 올 수 있다. 둘 다 처리하면 칸을 하나 건너뛰므로, 손을 떼기 전의 두 번째 것은 같은 누름으로 본다.
  const composingTabAt = useRef<number | null>(null);
  const flushTab = () => {
    const p = pendingTab.current;
    if (!p) return;
    pendingTab.current = null;
    runTab(p === "back");
  };

  /** 조합이 끝난 뒤 들어간 여는 괄호 뒤에 닫는 괄호를 넣고, 커서는 그 사이에 둔다. */
  const closeAfterInput = (open: string) => {
    const ta = ref.current;
    if (!ta || ta.selectionStart !== ta.selectionEnd) return;
    const c = ta.selectionStart;
    if (ta.value[c - 1] !== open) return;
    apply({ from: c, to: c, insert: PAIRS[open] ?? open, select: [c, c], original: "" });
  };

  /** 조합이 끝난 뒤 들어간 닫는 괄호 바로 뒤에 같은 괄호가 있으면(짝으로 넣어 둔 것) 뒤의 것을 지운다. */
  const skipAfterInput = (close: string) => {
    const ta = ref.current;
    if (!ta || ta.selectionStart !== ta.selectionEnd) return;
    const c = ta.selectionStart;
    if (ta.value[c - 1] !== close || ta.value[c] !== close) return;
    apply({ from: c, to: c + 1, insert: "", select: [c, c], original: close });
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

  /** "항상 보임" 칸을 고른 간단 템플릿의 본문으로 되돌린다. Ctrl+Z로 되살릴 수 있다. */
  const refill = (i: number) => {
    const ta = pads.current[i];
    if (!ta) return;
    const body = pinnedBodies(dict)[i - PADS];
    if (!isOpen(i)) {
      // 감춘 탭에는 커서를 둘 수 없어 execCommand가 다른 칸을 바꾼다. 값을 직접 넣는다.
      if (ta.value !== body) setPadText(i, body);
    } else if (ta.value !== body) {
      ta.focus();
      ta.select();
      const ok = body ? document.execCommand("insertText", false, body) : document.execCommand("delete");
      if (!ok) setPadText(i, body);
      ta.setSelectionRange(0, 0);
      ta.scrollTop = 0;
      setCaret(0);
    }
    last.current = null;
    // 미리 정해진 내용이 자동 복사로 클립보드를 덮지 않게 한다.
    setTyped(null);
  };

  /** 새로 쓰기(버튼, Alt+N): 묻지 않고 닫힌 칸까지 모두 지운다. "항상 보임" 칸은 처음 내용으로 되돌린다. execCommand로 지워서 칸마다 Ctrl+Z로 되살릴 수 있다. */
  const clearAll = () => {
    for (let i = TOTAL - 1; i >= PADS; i--) refill(i);
    // 뒤 칸부터 지워서 커서가 맨 위 칸에 남게 한다.
    for (let i = PADS - 1; i >= 0; i--) {
      const ta = pads.current[i];
      if (!ta) continue;
      if (!open[i]) {
        // 감춘 칸에는 커서를 둘 수 없어 execCommand가 다른 칸을 지운다. 값을 직접 비운다.
        if (ta.value) setPadText(i, "");
        continue;
      }
      ta.focus();
      ta.select();
      if (ta.value && !document.execCommand("delete")) setPadText(i, "");
    }
    setCaret(0);
    last.current = null;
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
      setBlock(null);
      if (e.key === "Tab" || (e.key === "Process" && e.code === "Tab")) {
        e.preventDefault();
        pendingTab.current = e.shiftKey ? "back" : "fwd";
        composingTabAt.current = Date.now();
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

    // Alt+Shift+방향키: 열 블록을 잡거나 넓힌다.
    const dir = ARROWS[e.key];
    if (e.altKey && e.shiftKey && !mod && dir) {
      e.preventDefault();
      let b = liveBlock(ta)?.b;
      if (!b) {
        const base = startBlock(cur, ta);
        const back = ta.selectionDirection === "backward";
        b = { ...base, a: cornerAt(base.rows, back ? en : s), h: cornerAt(base.rows, back ? s : en) };
      }
      showBlock(ta, { ...b, h: moveCorner(b.rows, b.h, dir, b.space, b.width) });
      return;
    }
    const live = liveBlock(ta);
    if (live) {
      // 보조 키만 누른 것과 복사·잘라내기·붙여 넣기(onCopy·onCut·onPaste가 받는다)는 블록을 그대로 둔다.
      if (["Alt", "Shift", "Control", "Meta"].includes(e.key)) return;
      if (mod && !e.altKey && !e.shiftKey && ["KeyC", "KeyX", "KeyV"].includes(e.code)) return;
      setBlock(null);
      if (e.key === "Escape") return;
      if ((e.key === "Backspace" || e.key === "Delete") && !mod && !e.altKey) {
        e.preventDefault();
        if (live.segs.some(([f, t]) => t > f)) apply(replaceBlock(ta.value, live.segs));
        return;
      }
      // 나머지 키는 블록을 풀고 보통 때처럼 한다.
    }

    if (mod && e.key === "Enter") {
      e.preventDefault();
      void copy();
      return;
    }
    // Ctrl+Shift+K: 줄 지우기 (VS Code와 같은 키). 한글 상태여도 같은 자리 키(code)로 본다.
    if (mod && e.shiftKey && !e.altKey && e.code === "KeyK") {
      e.preventDefault();
      const del = deleteLines(ta.value, s, en);
      if (del) apply(del);
      return;
    }
    // Alt+N: 새로 쓰기. Ctrl+N은 브라우저가 새 창으로 먼저 가져가서 못 쓴다. 한글 상태여도 같은 자리 키(code)로 본다.
    if (e.altKey && !mod && !e.shiftKey && e.code === "KeyN") {
      e.preventDefault();
      clearAll();
      return;
    }
    // Alt+↑/↓: 줄 옮기기 (VS Code와 같은 키).
    if (e.altKey && !mod && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const mv = moveLines(ta.value, s, en, e.key === "ArrowUp" ? "up" : "down");
      if (mv) apply(mv);
      return;
    }
    if (e.altKey && !mod && /^Digit[1-9]$/.test(e.code)) {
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
      // 손을 뗀 것(keyup)을 놓쳤더라도 다음 Tab까지 막지 않게 시간도 본다.
      const same = composingTabAt.current !== null && !e.repeat && Date.now() - composingTabAt.current < 500;
      composingTabAt.current = null;
      if (same) flushTab(); // 아직 처리하지 않았으면 지금, 이미 했으면 아무 일도 하지 않는다
      else runTab(e.shiftKey);
      return;
    }

    // 따옴표 ' " 짝 맞추기. 여는 것과 닫는 것이 같은 글자라 따로 본다.
    if (QUOTES.has(e.key)) {
      if (!collapsed) {
        // 선택한 글을 따옴표로 감싼다.
        e.preventDefault();
        const sel = ta.value.slice(s, en);
        apply({ from: s, to: en, insert: e.key + sel + e.key, select: [s + 1, en + 1], original: sel });
        return;
      }
      if (ta.value[s] === e.key) {
        // 바로 뒤의 닫는 따옴표를 건너뛴다.
        e.preventDefault();
        select([s + 1, s + 1]);
        return;
      }
      if (canPairQuote(ta.value, s)) {
        e.preventDefault();
        apply({ from: s, to: s, insert: e.key + e.key, select: [s + 1, s + 1], original: "" });
        return;
      }
      // 글자 바로 뒤(patient's, don't)는 그냥 따옴표 하나만 들어간다.
    }

    // 괄호 짝 맞추기. ( [ { 를 치면 닫는 괄호를 함께 넣고 커서를 그 사이에 둔다.
    // 글을 선택한 채 치면 선택한 글을 감싼다.
    const close = PAIRS[e.key];
    if (close) {
      e.preventDefault();
      const sel = ta.value.slice(s, en);
      apply({ from: s, to: en, insert: e.key + sel + close, select: collapsed ? [s + 1, s + 1] : [s + 1, en + 1], original: sel });
      return;
    }
    // 바로 뒤에 같은 닫는 괄호가 있으면 하나 더 넣지 않고 그 괄호를 건너뛴다.
    // ) ] 는 앞 단어를 푸는 글자이기도 해서, 풀 것이 있으면 풀면서 건너뛴다.
    if (collapsed && CLOSERS.has(e.key) && ta.value[s] === e.key) {
      e.preventDefault();
      const plan = TRIGGERS.has(e.key) ? planExpansion(ta.value, s, e.key, dict, today()) : null;
      if (plan) {
        const ed = { ...plan, to: s + 1 };
        apply(ed);
        done(ed);
      } else {
        select([s + 1, s + 1]);
      }
      return;
    }
    // 빈 괄호·따옴표 사이에서 Backspace: 둘을 함께 지운다.
    if (e.key === "Backspace" && collapsed && s > 0 && isEmptyPair(ta.value[s - 1], ta.value[s])) {
      e.preventDefault();
      apply({ from: s - 1, to: s + 1, insert: "", select: [s - 1, s - 1], original: ta.value.slice(s - 1, s + 1) });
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

  /** 열 블록을 클립보드에 넣는다. 잡힌 글자가 없으면 false(보통 복사에 맡긴다). */
  const copyBlock = (e: ReactClipboardEvent<HTMLTextAreaElement>, cut: boolean) => {
    const live = liveBlock(e.currentTarget);
    if (!live || !live.segs.some(([f, t]) => t > f)) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", blockText(live.b.text, live.segs));
    if (cut) {
      setBlock(null);
      apply(replaceBlock(live.b.text, live.segs));
    }
    // 자동 복사가 1초 뒤 칸 전체로 클립보드를 덮지 않게 한다.
    setTyped(null);
  };

  /** 열 블록의 네모. 줄마다 하나씩 그린다. 잡힌 글자가 없는 줄에는 가는 막대로 자리만 보인다. */
  const renderBlock = (b: Block) => (
    <div className="block-layer" aria-hidden="true" style={{ width: b.width, height: b.height }}>
      {blockSegs(b.rows, b.a, b.h).map(([f, t], n) => {
        const row = b.rows[Math.min(b.a.row, b.h.row) + n];
        const xOf = (p: number) => row.stops.find((s) => s.pos === p)!.x;
        return <span key={n} style={{ top: row.top - blockScroll, left: xOf(f), width: Math.max(2, xOf(t) - xOf(f)), height: row.height }} />;
      })}
    </div>
  );

  /** 칸 하나(번호, 복사·닫기 단추, 한/영 표시, 입력 창). 위 세 칸과 아래 "항상 보임" 칸이 함께 쓴다. */
  const renderPad = (i: number) => {
    const pinned = i >= PADS;
    const pinName = pinned ? pinnedOf(dict)[i - PADS] : "";
    return (
        <div className={i === cur ? "note-wrap cur" : "note-wrap"} hidden={!isOpen(i)}>
        <span className="pad-no" title={padName(i)}>{padNo(i)}</span>
        <div className="pad-tools">
        {pinned && !pinName && (
          <button type="button" title="예약어 등록의 간단 템플릿 줄에서 이 칸에 늘 띄울 것을 고른다." onClick={onOpenDict}>
            내용 고르기
          </button>
        )}
        {pinned && pinName && texts[i] !== filled[i - PADS] && (
          <button
            type="button"
            title={`고쳐 쓴 글을 지우고 ;${pinName}의 처음 내용으로 되돌린다. Ctrl+Z로 되살릴 수 있다.`}
            onMouseDown={(ev) => ev.preventDefault()}
            onClick={() => refill(i)}
          >
            처음 내용으로
          </button>
        )}
        <button
          type="button"
          title={`${padName(i)}의 글을 클립보드에 복사한다. EMR의 그 칸에서 Ctrl+V로 붙인다.`}
          onMouseDown={(ev) => ev.preventDefault()}
          onClick={() => void copyPad(i)}
        >
          복사 <kbd>Ctrl+Alt+{padNo(i)}</kbd>
        </button>
        {!pinned && openCount > 1 && (
          <button
            type="button"
            aria-label={`${i + 1}번 칸 닫기`}
            title={`${i + 1}번 칸을 닫는다. 쓴 글은 남고, 위 띠의 "+ ${i + 1}번 칸"을 누르면 다시 열린다.`}
            onMouseDown={(ev) => ev.preventDefault()}
            onClick={() => togglePad(i)}
          >
            ×
          </button>
        )}
        </div>
        {i === cur && (
        <span
          className={`ime ${layout ?? "unknown"}`}
          title="한/영 상태는 글자 키를 칠 때 짐작한다. 영문은 Caps Lock이 켜져 있으면 A, 꺼져 있으면 a. 앱을 연 뒤 글자를 한 번 치기 전에는 ?로 보인다."
        >
          {layout === "ko" ? "한" : layout === "en" ? (caps ? "A" : "a") : "?"}
          {caps && layout === null && <span className="caps">Caps</span>}
        </span>
        )}
        <textarea
          ref={(el) => {
            pads.current[i] = el;
            if (i === cur && el && !ref.current) ref.current = el;
          }}
          className="note"
          style={heights[i] == null ? undefined : { height: heights[i]!, minHeight: PAD_MIN }}
          placeholder={pinned && !pinName ? '"내용 고르기"로 늘 띄울 간단 템플릿을 정합니다. 그냥 써도 됩니다.' : undefined}
          aria-label={`노트패드 ${padName(i)}`}
          value={texts[i]}
          onFocus={(e) => {
            if (ref.current !== e.currentTarget) last.current = null;
            ref.current = e.currentTarget;
            setCur(i);
            setCaret(e.currentTarget.selectionEnd);
          }}
          spellCheck={false}
          onChange={(e) => {
            setPadText(i, e.target.value);
            setCaret(e.target.selectionEnd);
            // 영문 상태의 트리거는 onKeyDown에서 막고 풀므로 여기까지 오지 않는다.
            // 한글 조합을 끝내며 들어간 스페이스·Enter·구두점은 여기서 푼다.
            const ie = e.nativeEvent as InputEvent;
            // 한글 조합을 끝내며 들어간 괄호(키 입력 단계에서 처리하지 못한 것)도 짝을 맞춘다.
            if (!ie.isComposing && ie.inputType === "insertText" && ie.data) {
              const d = ie.data;
              const v = e.target.value;
              const c = e.target.selectionEnd;
              if (PAIRS[d]) window.setTimeout(() => closeAfterInput(d), 0);
              else if ((CLOSERS.has(d) || QUOTES.has(d)) && v[c] === d) window.setTimeout(() => skipAfterInput(d), 0);
              else if (QUOTES.has(d) && canPairQuote(v, c - 1) && !WORD_CHAR.test(v[c] ?? "")) window.setTimeout(() => closeAfterInput(d), 0);
            }
            const trig = ie.inputType === "insertLineBreak" ? "\n" : ie.inputType === "insertText" ? ie.data : null;
            if (!ie.isComposing && trig && TRIGGERS.has(trig)) window.setTimeout(() => expandAfterInput(trig), 0);
          }}
          onCopy={(e) => copyBlock(e, false)}
          onCut={(e) => copyBlock(e, true)}
          onScroll={(e) => blockRef.current?.pad === i && setBlockScroll(e.currentTarget.scrollTop)}
          onBlur={() => setBlock(null)}
          onPaste={(e) => {
            // 열 블록이 잡혀 있으면 줄마다 넣는다. 줄 수가 맞지 않으면 블록을 풀고 커서 자리에 보통 때처럼 붙인다.
            const live = liveBlock(e.currentTarget);
            if (live) {
              setBlock(null);
              const lines = pasteLines(e.clipboardData.getData("text/plain"), live.segs.length);
              if (lines) {
                e.preventDefault();
                apply(replaceBlock(live.b.text, live.segs, lines));
                return;
              }
            }
            // EMR에서 복사한 CBC·전해질·일반화학 결과지는 한 줄 요약으로, CT·MRI 소견서는 날짜·검사명과 소견으로 바꿔 넣는다. 바로 Backspace(또는 Ctrl+Z)면 원문으로 돌아간다.
            const pasted = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
            const summary = summarizeReports(pasted) ?? summarizeLabs(pasted);
            if (!summary) return;
            e.preventDefault();
            const ta = e.currentTarget;
            const from = ta.selectionStart;
            const end = from + summary.length;
            const ed: Edit = { from, to: ta.selectionEnd, insert: summary, select: [end, end], original: pasted };
            apply(ed);
            last.current = ed;
          }}
          onSelect={(e) => ref.current === e.currentTarget && setCaret(e.currentTarget.selectionEnd)}
          onMouseDown={(e) => {
            last.current = null;
            byMouse.current = true;
            setBlock(null);
            if (e.altKey && e.button === 0) {
              e.preventDefault();
              dragBlock(i, e.currentTarget, e.clientX, e.clientY);
            }
          }}
          onKeyDown={(e) => {
            byMouse.current = false;
            onKeyDown(e);
          }}
          onKeyUp={(e) => {
            setCaps(e.getModifierState("CapsLock"));
            // Alt를 떼면 브라우저가 메뉴로 포커스를 옮겨 블록이 풀리므로 막는다.
            if (e.key === "Alt" && blockRef.current) e.preventDefault();
            if (e.code === "Tab") composingTabAt.current = null;
          }}
          onCompositionStart={() => setLayout("ko")}
          onCompositionEnd={() => window.setTimeout(flushTab, 0)}
        />
        {blk?.pad === i && renderBlock(blk)}
        </div>
    );
  };

  /** 후보 목록. 지금 쓰는 칸이 있는 쪽(위 칸들 또는 "항상 보임")에 띄운다. */
  const candList = !blk && cands.length > 0 && (
          <aside className={cur >= PADS && sideOf(cur) === 0 ? "cands left" : "cands"} aria-label="후보">
            {cands.map((c, i) => (
              <button
                key={c.label}
                type="button"
                className="cand"
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => pick(i)}
              >
                <kbd>Alt+{i + 1}</kbd> {c.label}
              </button>
            ))}
          </aside>
  );

  return (
    <div className="editor">
      <div className="editor-bar">
        <button
          type="button"
          className="danger"
          onClick={clearAll}
        >
          새로 쓰기 <kbd>Alt+N</kbd>
        </button>
        <label className="autocopy" title="입력을 멈추고 1초 뒤 방금 쓴 칸의 본문을 클립보드에 복사한다. 실수로 창을 닫아도 붙여 넣어 되살릴 수 있다.">
          <input type="checkbox" checked={autoCopy} onChange={(e) => setAutoCopy(e.target.checked)} /> 자동 복사
          {autoCopy && copyFailed ? <span className="bad"> 실패(창을 눌러 다시 시도)</span> : copiedAt && <span className="copied">{copiedAt} 복사됨</span>}
        </label>
        <button type="button" onClick={() => void copy()}>
          지금 칸 복사 <kbd>Ctrl+Enter</kbd>
        </button>
        {open.map(
          (o, i) =>
            !o && (
              <button key={i} type="button" className="pad-open" title={`닫아 둔 ${i + 1}번 칸을 다시 연다.`} onClick={() => togglePad(i)}>
                + {i + 1}번 칸{texts[i].trim() && " (글 있음)"}
              </button>
            ),
        )}
        <span className="quick" role="group" aria-label="간단 템플릿 단추">
          {quickOf(dict).map((name, n) => {
            const has = !!name && dict.snippets.some((x) => x.name === name);
            return has ? (
              <button
                key={n}
                type="button"
                className="quick-btn"
                title={`간단 템플릿 ;${name}을 커서 자리에 넣는다. 예약어 등록의 간단 템플릿에서 바꾼다.`}
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => insertSnippet(name)}
              >
                ;{name}
              </button>
            ) : (
              <button
                key={n}
                type="button"
                className="quick-btn empty"
                title={`빈 간단 템플릿 단추 ${n + 1}. 누르면 예약어 등록으로 간다. 간단 템플릿 줄의 ${n + 1}을 누르면 여기에 올라온다.`}
                onClick={onOpenDict}
              >
                + 템플릿 {n + 1}
              </button>
            );
          })}
        </span>
      </div>
      <div className="editor-body">
        <div className="pads" style={{ "--pads": openCount } as CSSProperties}>
        {texts.slice(0, PADS).map((_, i) => (
        <Fragment key={i}>
        {renderPad(i)}
        {open[i] && (
        <div
          className="pad-handle"
          role="separator"
          aria-orientation="horizontal"
          title={
            open.includes(true, i + 1)
              ? `위아래로 끌어 ${i + 1}번 칸과 ${open.indexOf(true, i + 1) + 1}번 칸의 높이를 바꾼다. 두 번 누르면 모든 칸이 처음 높이로 돌아간다.`
              : `위아래로 끌어 ${i + 1}번 칸의 높이를 바꾼다. 두 번 누르면 모든 칸이 처음 높이로 돌아간다.`
          }
          onPointerDown={(e) => onHandleDown(i, e)}
          onPointerMove={onHandleMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onDoubleClick={() => setHeights(Array(PADS).fill(null))}
        />
        )}
        </Fragment>
        ))}
        </div>
        {/* 후보: 약어 앞 두 글자나 ;를 쳤을 때만 노트패드 오른쪽 위에 떠서 보인다. 따로 자리를 차지하지 않는다. */}
        {cur < PADS && candList}
      </div>
      {/* 항상 보임: 예약어 등록에서 고른 간단 템플릿이 미리 들어 있는 4·5번 칸. 쪽마다 탭이 둘이다. */}
      <div className="pinned">
        {Array.from({ length: SIDES }, (_, side) => {
          const mine = Array.from({ length: PINNED_SLOTS }, (_, n) => PADS + n).filter((i) => sideOf(i) === side);
          return (
            <div key={side} className="pin-side">
              <div className="pin-tabs" role="tablist" aria-label={side === 0 ? "왼쪽 항상 보임" : "오른쪽 항상 보임"}>
                {mine.map((i) => {
                  const name = pinnedOf(dict)[i - PADS];
                  const edited = texts[i].trim() !== "" && texts[i] !== filled[i - PADS];
                  return (
                    <button
                      key={i}
                      type="button"
                      role="tab"
                      aria-selected={isOpen(i)}
                      className={isOpen(i) ? "on" : ""}
                      title={`${PINNED_LABELS[i - PADS]}: ${name ? `;${name}` : "비어 있음"}${edited ? " (고쳐 쓴 글 있음)" : ""}`}
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => showTab(i)}
                    >
                      <b>{tabOf(i) + 1}번</b> {name ? `;${name}` : "비어 있음"}
                      {edited && " •"}
                    </button>
                  );
                })}
              </div>
              {mine.map((i) => (
                <Fragment key={i}>{renderPad(i)}</Fragment>
              ))}
            </div>
          );
        })}
        {cur >= PADS && candList}
      </div>
    </div>
  );
}
