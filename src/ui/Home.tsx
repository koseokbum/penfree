import { RECORDS } from "../schema/index.ts";
import type { Item, Line, RecordDef, Section } from "../schema/types.ts";
import { HEADER_RE } from "../schema/types.ts";

/** 블록 헤더에서 [SUMMARY] 같은 이름만 뽑는다. */
export function blockName(s: Section): string {
  const lit = s.header.toks.map((t) => (t.kind === "lit" ? t.text : "")).join("");
  return HEADER_RE.exec(lit)?.[0] ?? s.id;
}

/** 블록 헤더의 한글 이름. ASM은 책의 용어(항발작약)를 따른다. */
const KO_NAME: Record<string, string> = {
  "[SUMMARY]": "요약",
  "[VISIT]": "방문",
  "[CC]": "주호소",
  "[STABLE]": "발작 없이 안정",
  "[INTERVAL]": "지난 방문 이후 경과",
  "[SEIZURE TYPES]": "발작 유형",
  "[OTHER EVENTS]": "발작 외 사건",
  "[FIRST SEIZURE]": "첫 발작",
  "[RISK FACTORS]": "위험 인자",
  "[ASM CURRENT]": "현재 항발작약",
  "[ASM HISTORY]": "항발작약 투약력",
  "[ASM CHANGE]": "항발작약 변경",
  "[COMORBIDITIES]": "동반 질환",
  "[OTHER MEDICATIONS]": "다른 복용 약",
  "[SOCIAL]": "사회력",
  "[EXAM]": "진찰",
  "[INVESTIGATIONS]": "검사",
  "[ASSESSMENT]": "평가",
  "[PLAN]": "계획",
};

/** 줄의 항목 이름. "Date:" 같은 글자가 앞에 있으면 그것을, 칸으로 시작하면 칸의 힌트를 쓴다. */
function lineLabel(line: Line): string {
  const first = line.toks[0];
  if (!first) return "";
  if (first.kind === "slot") return first.hint.split(/[:(]/)[0].trim();
  if (first.kind !== "lit") return "";
  return first.text.split(":")[0].replace(/[{#].*$/, "").replace(/-$/, "").trim();
}

/** 카드에 보여 줄 블록 안의 항목 이름 (앞에서 다섯 개). 미리 채워 두는 줄이 있으면 그 이름을 쓴다. */
function itemLabels(s: Section): string[] {
  const names = s.items.flatMap((it: Item) => {
    if (it.kind === "line") return [lineLabel(it)];
    const seeded = (it.seed ?? []).flatMap((o) => Object.values(o).slice(0, 1));
    return seeded.length ? seeded : it.lines.slice(0, 1).map(lineLabel);
  });
  const uniq = [...new Set(names.filter((x) => x && x.length <= 28))];
  return uniq.length > 5 ? [...uniq.slice(0, 5), "…"] : uniq;
}

type Props = {
  def: RecordDef | null;
  chosen: string[];
  onPickType: (id: string) => void;
  onToggle: (sectionId: string) => void;
  onSetAll: (on: boolean) => void;
  onStart: () => void;
};

export function Home({ def, chosen, onPickType, onToggle, onSetAll, onStart }: Props) {
  return (
    <div className="app home">
      <h1>뇌전증 기록 입력</h1>
      <p className="dim">기록 종류를 고르고, 이번 기록에 쓸 블록을 눌러 켜고 끈다. 입력한 내용은 저장되지 않는다.</p>
      <div className="choices">
        {RECORDS.map((r, i) => (
          <button key={r.id} type="button" className={`choice ${def?.id === r.id ? "on" : ""}`} autoFocus={!def && i === 0} aria-pressed={def?.id === r.id} onClick={() => onPickType(r.id)}>
            {r.title}
          </button>
        ))}
      </div>

      {def && (
        <>
          <div className="pick-bar">
            <strong>
              {def.title} 블록 {chosen.length}/{def.sections.length}개 선택
            </strong>
          </div>
          <div className="cards">
            {def.sections.map((s) => {
              const on = chosen.includes(s.id);
              const name = blockName(s);
              return (
                <button key={s.id} type="button" className={`card ${on ? "on" : ""}`} title={itemLabels(s).join(" · ")} aria-pressed={on} onClick={() => onToggle(s.id)}>
                  <span className="card-head">
                    <span className="card-ko">{KO_NAME[name] ?? name}</span>
                    <span className="card-mark">{on ? "✓" : ""}</span>
                  </span>
                  <span className="card-name">{name}</span>
                  {s.optional && <span className="card-note">비워 두면 출력하지 않음</span>}
                </button>
              );
            })}
          </div>
          <div className="pick-actions">
            <button type="button" className="primary" disabled={chosen.length === 0} onClick={onStart}>
              입력 시작
            </button>
            <button type="button" className="ghost" onClick={() => onSetAll(false)}>
              모두 끄기
            </button>
            <button type="button" className="ghost" onClick={() => onSetAll(true)}>
              모두 켜기
            </button>
          </div>
        </>
      )}
    </div>
  );
}
