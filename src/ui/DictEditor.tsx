import { useEffect, useMemo, useRef, useState } from "react";
import type { Dict } from "../expand/engine.ts";
import { dictProblems } from "../expand/engine.ts";
import { openRegistry, useRegistry } from "../dict/registry.ts";
import { PINNED_LABELS, PINNED_ORDER, exportDict, mergeDefaults, parseDict, pinnedOf, quickOf, replaceSlotName, togglePinned, toggleQuick } from "../dict/store.ts";


/**
 * 보여 줄 순서(원래 번호의 목록). 이름이 빈 줄(방금 추가한 것)을 맨 위에 새것부터 두고, 나머지는 알파벳 순서(대소문자 무시)다.
 * 같은 이름끼리는 저장 순서를 지킨다.
 */
function displayOrder(names: string[]): number[] {
  return names
    .map((k, i) => ({ k, i }))
    .sort((x, y) => {
      if (!x.k || !y.k) return x.k ? 1 : y.k ? -1 : y.i - x.i;
      return x.k.localeCompare(y.k, "en", { sensitivity: "base", numeric: true });
    })
    .map((x) => x.i);
}

/** 사전(약어·간단 템플릿) 편집. 고치는 즉시 저장된다(App이 localStorage에 쓴다). */
export function DictEditor({ dict, onChange }: { dict: Dict; onChange: (d: Dict) => void }) {
  const [status, setStatus] = useState("");
  const registry = useRegistry();
  // 약어·간단 템플릿 칸과 간단 템플릿 하나하나는 처음에 접어 둔다. 펼친 간단 템플릿의 번호만 기억한다.
  const [openSnips, setOpenSnips] = useState<Set<number>>(() => new Set());
  const file = useRef<HTMLInputElement>(null);
  const toggleSnip = (i: number) =>
    setOpenSnips((prev) => {
      const next = new Set(prev);
      if (!next.delete(i)) next.add(i);
      return next;
    });
  // 노트패드 위 띠의 간단 템플릿 단추 여섯 칸. 칸마다 간단 템플릿 이름("": 빈 칸).
  const quick = quickOf(dict);
  // 노트패드 아래 "항상 보임" 자리(왼쪽·오른쪽에 탭 둘씩).
  const pinned = pinnedOf(dict);
  const removeSnip = (i: number) => {
    const snippets = dict.snippets.filter((_, j) => j !== i);
    // 지운 간단 템플릿이 단추나 "항상 보임" 칸에 올라 있었으면 그 칸을 비운다(같은 이름이 또 있으면 그대로 둔다).
    const gone = dict.snippets[i]?.name;
    const keep = !gone || snippets.some((s) => s.name === gone);
    const next = { ...dict, snippets };
    onChange(keep ? next : replaceSlotName(next, gone, ""));
    // 지운 것 뒤의 번호를 하나씩 당긴다.
    setOpenSnips((prev) => new Set([...prev].filter((j) => j !== i).map((j) => (j > i ? j - 1 : j))));
  };
  const problems = dictProblems(dict);

  // 약어와 간단 템플릿은 알파벳 순서로 보여 준다. 저장 순서는 그대로 두므로 겹치는 것은 여전히 먼저 등록한 것이 쓰인다.
  // 치는 동안 줄이 자리를 옮기지 않게, 줄 수가 바뀌거나 사전을 통째로 바꿀 때·칸을 다시 펼 때만 다시 정렬한다.
  const [sortTick, setSortTick] = useState(0);
  const resort = () => setSortTick((n) => n + 1);
  const abbrevOrder = useMemo(
    () => displayOrder(dict.abbrevs.map((a) => a.key)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dict.abbrevs.length, sortTick],
  );
  const snippetOrder = useMemo(
    () => displayOrder(dict.snippets.map((s) => s.name)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dict.snippets.length, sortTick],
  );

  // 위 띠의 추가 단추: 그 칸을 펼치고 빈 줄을 목록 맨 위에 넣은 뒤, 화면에 나타나면 이름 입력에 커서를 둔다.
  const abbrevSec = useRef<HTMLDetailsElement>(null);
  const snippetSec = useRef<HTMLDetailsElement>(null);
  const added = useRef<HTMLDetailsElement | null>(null);
  useEffect(() => {
    const input = added.current?.querySelector<HTMLInputElement>("input.k");
    added.current = null;
    input?.focus({ preventScroll: true });
    input?.scrollIntoView({ block: "center" });
  }, [dict.abbrevs.length, dict.snippets.length]);
  const reveal = (sec: HTMLDetailsElement | null) => {
    if (sec) sec.open = true;
    added.current = sec;
  };
  const addAbbrev = () => {
    reveal(abbrevSec.current);
    onChange({ ...dict, abbrevs: [...dict.abbrevs, { key: "", text: "" }] });
  };
  const addSnippet = () => {
    reveal(snippetSec.current);
    // 새 간단 템플릿은 바로 쓸 수 있게 펼쳐서 넣는다.
    setOpenSnips((prev) => new Set(prev).add(dict.snippets.length));
    onChange({ ...dict, snippets: [...dict.snippets, { name: "", body: "" }] });
  };

  const setAbbrev = (i: number, k: "key" | "text", v: string) =>
    onChange({ ...dict, abbrevs: dict.abbrevs.map((a, j) => (j === i ? { ...a, [k]: k === "key" ? v.trim() : v } : a)) });
  const setSnippet = (i: number, k: "name" | "body", v: string) => {
    const val = k === "name" ? v.trim().replace(/^;/, "") : v;
    const snippets = dict.snippets.map((s, j) => (j === i ? { ...s, [k]: val } : s));
    // 이름을 바꾸면 단추와 "항상 보임" 칸에 올린 이름도 따라 바꾼다(같은 옛 이름이 또 남아 있으면 그대로 둔다).
    const old = dict.snippets[i]?.name;
    const follow = k === "name" && !!old && !snippets.some((s) => s.name === old);
    const next = { ...dict, snippets };
    onChange(follow ? replaceSlotName(next, old, val) : next);
  };

  const importFile = async (f: File) => {
    try {
      const d = parseDict(JSON.parse(await f.text()));
      // 파일에 없는 기본 약어·간단 템플릿은 덧붙인다. 파일에 있는 것은 그대로 둔다.
      const m = mergeDefaults(d);
      onChange(m.dict);
      resort();
      const extra = m.abbrevs + m.snippets > 0 ? ` 파일에 없던 기본 약어 ${m.abbrevs}개, 기본 간단 템플릿 ${m.snippets}개를 더했다.` : "";
      setStatus(`가져왔다: 약어 ${d.abbrevs.length}개, 간단 템플릿 ${d.snippets.length}개.${extra}`);
    } catch (err) {
      setStatus(`가져오지 못했다: ${(err as Error).message}`);
    }
  };

  return (
    <div className="dict">
      <div className="dict-bar">
        <button type="button" className="dict-add" onClick={addAbbrev}>+ 약어 추가</button>
        <button type="button" className="dict-add" onClick={addSnippet}>+ 간단 템플릿 추가</button>
        <button type="button" onClick={() => exportDict(dict)}>예약어 사전(JSON) 내보내기</button>
        <button type="button" onClick={() => file.current?.click()}>예약어 사전(JSON) 가져오기</button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importFile(f);
            e.target.value = "";
          }}
        />
        {registry.dir && (
          <button type="button" title={registry.dir} onClick={() => void openRegistry()}>
            사전 폴더 열기
          </button>
        )}
        <span className="dim">
          {registry.dir ? "고치는 즉시 앱과 abbr-registry 폴더에 저장된다." : "고치는 즉시 이 브라우저에 저장된다."} 사전에는 환자 정보를 넣지 않는다.
          {registry.savedAt && !registry.error && ` (폴더에 ${registry.savedAt} 저장됨)`}
        </span>
      </div>
      {registry.error && <div className="banner warn">사전을 abbr-registry 폴더에 저장하지 못했다(앱 안에는 저장되어 있다): {registry.error}</div>}
      {registry.restored && <div className="banner ok">앱에 저장된 사전이 없어서 abbr-registry 폴더의 사전을 불러왔다.</div>}
      {status && <div className="banner ok">{status}</div>}
      {problems.length > 0 && (
        <div className="banner warn">
          {problems.map((p) => (
            <div key={p}>{p}</div>
          ))}
        </div>
      )}

      <details ref={abbrevSec} className="dict-sec" onToggle={(e) => e.currentTarget.open && resort()}>
        <summary>
          <h2>약어 <small>{dict.abbrevs.length}개 · 대소문자를 가리지 않는다(LEV·lev) · 단어 경계에서 풀린다</small></h2>
        </summary>
        <table>
          <thead>
            <tr>
              <th>약어</th>
              <th>풀어 쓴 말</th>
              <th title="켜면 대소문자까지 같을 때만 푼다">대소문자 구분</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {abbrevOrder.map((i) => dict.abbrevs[i]).map((a, n) => { const i = abbrevOrder[n]; return (
              <tr key={i}>
                <td><input className="k" value={a.key} onChange={(e) => setAbbrev(i, "key", e.target.value)} /></td>
                <td><input className="v" value={a.text} onChange={(e) => setAbbrev(i, "text", e.target.value)} /></td>
                <td className="center">
                  <input
                    type="checkbox"
                    checked={!!a.exact}
                    onChange={(e) =>
                      onChange({ ...dict, abbrevs: dict.abbrevs.map((x, j) => (j === i ? { key: x.key, text: x.text, ...(e.target.checked ? { exact: true } : {}) } : x)) })
                    }
                  />
                </td>
                <td>
                  <button type="button" className="mini" onClick={() => onChange({ ...dict, abbrevs: dict.abbrevs.filter((_, j) => j !== i) })}>
                    삭제
                  </button>
                </td>
              </tr>
            ); })}
          </tbody>
        </table>
      </details>

      <details ref={snippetSec} className="dict-sec" onToggle={(e) => e.currentTarget.open && resort()}>
        <summary>
          <h2>간단 템플릿 <small>{dict.snippets.length}개 · ;이름 다음 Tab · {"<<힌트>>"}는 채울 칸 · {"<<=값>>"}은 Tab으로 확정하는 기본값 칸 · {"{today}"}는 오늘 날짜</small></h2>
        </summary>
        <p className="quick-help">
          <b>노트패드 단추</b> 자주 쓰는 간단 템플릿 줄의 <b>1~6</b>를 누르면 노트패드 위 띠의 그 번호 단추에 올라간다. 다시 누르면 내려간다.
          {" 지금: "}
          {quick.map((q, n) => (
            <span key={n} className={q ? "quick-now" : "quick-now empty"}>
              {n + 1} {q ? `;${q}` : "비어 있음"}
            </span>
          ))}
        </p>
        <p className="quick-help">
          <b>항상 보임</b> 간단 템플릿 줄의 <b>왼쪽1번</b> · <b>왼쪽2번</b> · <b>오른쪽1번</b> · <b>오른쪽2번</b>을 누르면 그 내용이 노트패드 아래 왼쪽·오른쪽 칸의 그 번호 탭에 늘 들어 있다. 거기서 고쳐 써도 여기의 본문은 바뀌지 않는다. 다시 누르면 내려간다.
          {" 지금: "}
          {PINNED_ORDER.map((n) => (
            <span key={n} className={pinned[n] ? "quick-now" : "quick-now empty"}>
              {PINNED_LABELS[n]} {pinned[n] ? `;${pinned[n]}` : "비어 있음"}
            </span>
          ))}
        </p>
        {snippetOrder.map((i) => {
          const s = dict.snippets[i];
          const open = openSnips.has(i);
          // 같은 이름이 둘이면 먼저 등록한 것이 쓰이므로, 단추 표시도 그것에만 켠다.
          const first = dict.snippets.findIndex((x) => x.name === s.name) === i;
          return (
            <div className="snip" key={i}>
              <div className="snip-head">
                <button type="button" className="mini fold" aria-expanded={open} title={open ? "접기" : "펼치기"} onClick={() => toggleSnip(i)}>
                  {open ? "▾" : "▸"}
                </button>
                <span className="semi">;</span>
                <input className="k" value={s.name} placeholder="이름" onChange={(e) => setSnippet(i, "name", e.target.value)} />
                {!open && (
                  <span className="snip-preview" onClick={() => toggleSnip(i)}>
                    {s.body.split("\n")[0] || "(빈 본문)"}
                  </span>
                )}
                <span className="slots" role="group" aria-label="노트패드 단추">
                  {quick.map((q, n) => {
                    const on = !!s.name && first && q === s.name;
                    return (
                      <button
                        key={n}
                        type="button"
                        className={on ? "slot on" : "slot"}
                        aria-pressed={on}
                        disabled={!s.name || !first}
                        title={
                          !s.name
                            ? "이름을 먼저 적는다"
                            : on
                              ? `노트패드 단추 ${n + 1}번에서 내린다`
                              : `노트패드 단추 ${n + 1}번에 올린다${q ? ` (지금은 ;${q})` : ""}`
                        }
                        onClick={() => onChange(toggleQuick(dict, n, s.name))}
                      >
                        {n + 1}
                      </button>
                    );
                  })}
                </span>
                <span className="slots pin" role="group" aria-label="항상 보임">
                  <span className="slots-label">항상 보임</span>
                  {PINNED_ORDER.map((n) => {
                    const q = pinned[n];
                    const on = !!s.name && first && q === s.name;
                    return (
                      <button
                        key={n}
                        type="button"
                        className={on ? "slot on" : "slot"}
                        aria-pressed={on}
                        disabled={!s.name || !first}
                        title={
                          !s.name
                            ? "이름을 먼저 적는다"
                            : on
                              ? `노트패드 아래 ${PINNED_LABELS[n]} 탭에서 내린다`
                              : `노트패드 아래 ${PINNED_LABELS[n]} 탭에 늘 띄운다${q ? ` (지금은 ;${q})` : ""}`
                        }
                        onClick={() => onChange(togglePinned(dict, n, s.name))}
                      >
                        {PINNED_LABELS[n]}
                      </button>
                    );
                  })}
                </span>
                <button type="button" className="mini" onClick={() => removeSnip(i)}>
                  삭제
                </button>
              </div>
              {open && (
                <textarea
                  className="snip-body"
                  value={s.body}
                  rows={Math.max(3, s.body.split("\n").length)}
                  spellCheck={false}
                  onChange={(e) => setSnippet(i, "body", e.target.value)}
                />
              )}
            </div>
          );
        })}
      </details>
    </div>
  );
}
