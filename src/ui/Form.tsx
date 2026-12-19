// 양식 정의를 입력 폼으로 그린다. 줄은 출력과 같은 모양이고, 칸만 입력 칸으로 바뀐다.
import { useLayoutEffect, useRef } from "react";
import type { Group, Line, Lit, RecordDef, Section, Slot, Values } from "../schema/types.ts";
import { countKey, groupCount, groupIndex, rowKey } from "../schema/types.ts";
import { datesOk, doseParts } from "../render/render.ts";
import { expandDates } from "../schema/dates.ts";
import { completeDrug, drugMatches } from "../schema/values.ts";
import { hangulToLatin } from "./hangul.ts";

export type FormCtx = {
  def: RecordDef;
  values: Values;
  focusKey: string | null;
  setValue: (key: string, value: string, section: Section) => void;
  setFocus: (key: string | null) => void;
  addRow: (g: Group) => void;
  removeRow: (g: Group, i: number) => void;
  /** 블록을 이번 기록에서 뺀다. 입력값은 남겨 두어 "블록 고르기"에서 다시 켜면 돌아온다. */
  removeSection: (s: Section) => void;
};

type Idx = { letter: string; num: string };

/** 글자 폭을 어림한다 (한글은 두 칸). */
const vlen = (s: string) => [...s].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2e7f ? 2 : 1), 0);

/** 다음(또는 이전) 입력 칸으로 간다. */
export function focusSibling(el: HTMLElement, dir: 1 | -1) {
  const all = [...document.querySelectorAll<HTMLTextAreaElement>("textarea[data-slot]")];
  all[all.indexOf(el as HTMLTextAreaElement) + dir]?.focus();
}

export function chipsFor(ctx: FormCtx, slot: Slot, fullKey: string): string[] {
  // 약 이름 칸은 지금 친 글자로 시작하는 성분명을 보여 준다.
  if (slot.fmt === "drug") return drugMatches(ctx.values[fullKey] ?? "");
  const s = (ctx.def.suggest?.[fullKey] ?? ctx.def.suggest?.[slot.key])?.(ctx.values)?.trim();
  return [...(s ? [s] : []), ...slot.chips.filter((c) => c !== s)];
}

export function applyChip(slot: Slot, current: string, chip: string): string {
  if (!slot.append || !current.trim()) return chip;
  const parts = current.split(",").map((x) => x.trim());
  return parts.includes(chip) ? current : `${current.trim()}, ${chip}`;
}

function SlotInput({ ctx, slot, fullKey, section, wide }: { ctx: FormCtx; slot: Slot; fullKey: string; section: Section; wide: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const value = ctx.values[fullKey] ?? "";
  const calc = !value ? (ctx.def.calc?.[slot.key]?.(ctx.values) ?? "") : "";
  const placeholder = calc || slot.hint || (slot.chips.length ? "선택" : "");
  const multi = slot.fmt === "multi";
  const drug = slot.fmt === "drug";

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value, placeholder]);

  const chips = chipsFor(ctx, slot, fullKey);
  const width = wide ? undefined : `${Math.min(Math.max(vlen(value || placeholder) + 3, 7), 44)}ch`;

  return (
    <textarea
      ref={ref}
      data-slot={fullKey}
      className={["slot", wide ? "wide" : "", slot.fmt === "seed" ? "seed" : ""].join(" ")}
      style={{ width }}
      rows={1}
      value={value}
      placeholder={placeholder}
      spellCheck={false}
      lang={drug ? "en" : undefined}
      autoCapitalize={drug ? "off" : undefined}
      onFocus={() => ctx.setFocus(fullKey)}
      onChange={(e) => {
        let x = e.target.value.replaceAll("->", "→");
        // 약 이름 칸은 한글로 쳐도 영문 소문자로 받는다. 글자를 조합하는 동안에는 건드리지 않는다.
        if (drug && !(e.nativeEvent as InputEvent).isComposing) x = hangulToLatin(x);
        ctx.setValue(fullKey, x, section);
      }}
      onCompositionEnd={(e) => {
        if (drug) ctx.setValue(fullKey, hangulToLatin(e.currentTarget.value), section);
      }}
      onBlur={(e) => {
        const v = e.currentTarget.value;
        // 약 이름은 한글을 영문으로, 나머지 칸은 줄여 쓴 날짜를 YYYY-MM-DD로 바꿔 보여 준다.
        const x = drug ? hangulToLatin(v) : datesOk(slot) ? expandDates(v) : v;
        if (x !== v) ctx.setValue(fullKey, x, section);
      }}
      onKeyDown={(e) => {
        // 약 이름 칸: 앞 세 글자 이상이면 Tab이나 →(커서가 끝에 있을 때)로 성분명을 채운다.
        // 채울 것이 없으면 평소처럼 다음 칸으로 가거나 커서를 옮긴다.
        if (slot.fmt === "drug" && !e.altKey && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing) {
          const el = e.currentTarget;
          const atEnd = el.selectionStart === el.value.length && el.selectionEnd === el.value.length;
          if ((e.key === "Tab" && !e.shiftKey) || (e.key === "ArrowRight" && atEnd)) {
            const done = completeDrug(value);
            if (done) {
              e.preventDefault();
              ctx.setValue(fullKey, done, section);
              return;
            }
          }
        }
        if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing && !(multi && !e.altKey)) {
          e.preventDefault();
          focusSibling(e.currentTarget, e.shiftKey ? -1 : 1);
        } else if (e.altKey && /^Digit[1-9]$/.test(e.code)) {
          const chip = chips[Number(e.code.slice(5)) - 1];
          if (chip !== undefined) {
            e.preventDefault();
            ctx.setValue(fullKey, applyChip(slot, value, chip), section);
          }
        }
      }}
    />
  );
}

const DOSE_TIMES = ["아침", "점심", "저녁", "취침"];

/**
 * 용량 칸: 아침·점심·저녁·취침 네 칸. 점심과 취침은 0으로 시작한다.
 * 값은 "a-b-c-d" 한 줄로 저장하고, 네 칸이 모두 비면 빈 값으로 둔다(줄이 비었는지 볼 때 세지 않게).
 */
function DoseInput({ ctx, fullKey, section }: { ctx: FormCtx; fullKey: string; section: Section }) {
  const parts = doseParts(ctx.values[fullKey]);
  const set = (i: number, x: string) => {
    const next = parts.map((p, j) => (j === i ? x.replace(/[^\d.]/g, "") : p));
    ctx.setValue(fullKey, next.every((p) => !p) ? "" : next.join("-"), section);
  };
  return (
    <span className="dose">
      {DOSE_TIMES.map((t, i) => (
        <span key={t} className="dose-part">
          {i > 0 && <span className="lit">-</span>}
          <textarea
            data-slot={`${fullKey}~${i}`}
            className="slot dose-in"
            rows={1}
            value={parts[i]}
            placeholder={t}
            title={`${t} 1회 용량 (mg)`}
            inputMode="decimal"
            spellCheck={false}
            onFocus={(e) => {
              ctx.setFocus(fullKey);
              e.currentTarget.select();
            }}
            onChange={(e) => set(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                focusSibling(e.currentTarget, e.shiftKey ? -1 : 1);
              }
            }}
          />
        </span>
      ))}
    </span>
  );
}

function LineView({ ctx, line, section, keyOf, idx }: { ctx: FormCtx; line: Line; section: Section; keyOf: (k: string) => string; idx: Idx }) {
  const lit = (t: Lit) => t.text.replace("{#A}", idx.letter).replace("{#1}", idx.num).replace("{#n}", idx.num);
  const flat = line.toks.flatMap((t) => (t.kind === "opt" ? t.toks.map((x) => ({ tok: x, opt: true })) : [{ tok: t as Lit | Slot, opt: false }]));
  const slots = flat.filter((x) => x.tok.kind === "slot");
  const lastSlot = slots[slots.length - 1]?.tok;
  const focused = slots.map((x) => x.tok as Slot).find((s) => keyOf(s.key) === ctx.focusKey);
  const chips = focused ? chipsFor(ctx, focused, keyOf(focused.key)) : [];

  return (
    <div className={`line ${line.mode}`}>
      <div className="line-row">
        {flat.map(({ tok, opt }, i) =>
          tok.kind === "lit" ? (
            <span key={i} className={`lit ${opt ? "opt" : ""}`}>
              {lit(tok)}
            </span>
          ) : tok.fmt === "dose" ? (
            <DoseInput key={i} ctx={ctx} fullKey={keyOf(tok.key)} section={section} />
          ) : (
            <SlotInput key={i} ctx={ctx} slot={tok} fullKey={keyOf(tok.key)} section={section} wide={tok === lastSlot || tok.fmt === "multi" || tok.hint.length > 14} />
          ),
        )}
      </div>
      {focused && chips.length > 0 && (
        <div className="chips">
          {chips.map((c, i) => (
            <button
              key={c}
              type="button"
              tabIndex={-1}
              className={`chip ${(ctx.values[keyOf(focused.key)] ?? "") === c ? "on" : ""}`}
              title={i < 9 ? `Alt+${i + 1}` : undefined}
              // mousedown에서 기본 동작을 막아 입력 칸의 초점을 유지한다.
              onMouseDown={(e) => {
                e.preventDefault();
                const k = keyOf(focused.key);
                ctx.setValue(k, applyChip(focused, ctx.values[k] ?? "", c), section);
              }}
            >
              {i < 9 && <kbd>{i + 1}</kbd>}
              {c}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function GroupView({ ctx, g, section }: { ctx: FormCtx; g: Group; section: Section }) {
  const n = groupCount(g, ctx.values);
  const fixed = Boolean(g.countFrom);
  return (
    <div className={`group ${g.block ? "block" : ""}`}>
      {Array.from({ length: n }, (_, i) => (
        <div className="group-row" key={i}>
          <div className="group-lines">
            {g.lines.map((ln, j) => (
              <LineView key={j} ctx={ctx} line={ln} section={section} keyOf={(k) => rowKey(g.group, i, k)} idx={{ letter: String.fromCharCode(65 + i), num: String(i + 1) }} />
            ))}
          </div>
          {!fixed && n > g.min && (
            <button type="button" tabIndex={-1} className="mini" title="이 줄 지우기" onClick={() => ctx.removeRow(g, i)}>
              ×
            </button>
          )}
        </div>
      ))}
      {!fixed && (
        <button type="button" tabIndex={-1} className="mini add" onClick={() => ctx.addRow(g)}>
          + {g.addLabel}
        </button>
      )}
    </div>
  );
}

export function Form({ ctx }: { ctx: FormCtx }) {
  const none = { letter: "", num: "" };
  const groups = groupIndex(ctx.def);
  // 묶음이 바뀌는 섹션 위에 여백을 더 둔다 (출력의 빈 줄 두 개와 같은 자리).
  const startsGroup = (i: number) => i > 0 && groups.get(ctx.def.sections[i].id) !== groups.get(ctx.def.sections[i - 1].id);
  return (
    <form className="form" onSubmit={(e) => e.preventDefault()} autoComplete="off">
      {ctx.def.sections.map((s, si) => (
        <section key={s.id} className={`sec ${s.optional ? "optional" : ""} ${startsGroup(si) ? "group-start" : ""}`} data-section={s.id}>
          {s.header.toks.length > 0 && (
            <header>
              <LineView ctx={ctx} line={s.header} section={s} keyOf={(k) => k} idx={none} />
              {s.optional && <span className="tag">비워 두면 출력하지 않음</span>}
              <button type="button" tabIndex={-1} className="mini del" title="이 블록을 이번 기록에서 뺀다" onClick={() => ctx.removeSection(s)}>
                삭제
              </button>
            </header>
          )}
          {s.items.map((it, i) => (it.kind === "line" ? <LineView key={i} ctx={ctx} line={it} section={s} keyOf={(k) => k} idx={none} /> : <GroupView key={i} ctx={ctx} g={it} section={s} />))}
        </section>
      ))}
    </form>
  );
}

/** 묶음의 i번째 줄을 지우고 뒤의 줄을 당긴다. */
export function removeGroupRow(values: Values, g: Group, i: number): Values {
  const n = groupCount(g, values);
  const out: Values = {};
  const prefix = `${g.group}.`;
  for (const [k, val] of Object.entries(values)) {
    if (!k.startsWith(prefix)) {
      out[k] = val;
      continue;
    }
    const [, idxStr, ...rest] = k.split(".");
    const idx = Number(idxStr);
    if (idx === i) continue;
    out[rowKey(g.group, idx > i ? idx - 1 : idx, rest.join("."))] = val;
  }
  out[countKey(g.group)] = String(Math.max(g.min, n - 1));
  return out;
}
