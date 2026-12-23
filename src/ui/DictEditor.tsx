import { useMemo, useRef, useState } from "react";
import type { Dict } from "../expand/engine.ts";
import { dictProblems } from "../expand/engine.ts";
import { DEFAULT_DICT } from "../dict/defaults.ts";
import { exportDict, mergeDefaults, parseDict, pinnedOf, quickOf, replaceSlotName, togglePinned, toggleQuick } from "../dict/store.ts";

const PINNED_LABELS = ["왼쪽", "오른쪽"];

/** 사전(약어·간단 템플릿) 편집. 고치는 즉시 저장된다(App이 localStorage에 쓴다). */
export function DictEditor({ dict, onChange }: { dict: Dict; onChange: (d: Dict) => void }) {
  const [status, setStatus] = useState("");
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
  // 노트패드 아래 "항상 보임" 두 칸(왼쪽, 오른쪽).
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

  // 약어는 알파벳 순서(대소문자 무시)로 보여 준다. 저장 순서는 그대로 두므로 겹치는 약어는 여전히 앞의 것이 쓰인다.
  // 치는 동안 줄이 자리를 옮기지 않게, 줄 수가 바뀌거나 사전을 통째로 바꿀 때·약어 칸을 다시 펼 때만 다시 정렬한다.
  const [sortTick, setSortTick] = useState(0);
  const resort = () => setSortTick((n) => n + 1);
  const abbrevOrder = useMemo(
    () =>
      dict.abbrevs
        .map((a, i) => ({ k: a.key, i }))
        .sort((x, y) => (!x.k ? 1 : !y.k ? -1 : x.k.localeCompare(y.k, "en", { sensitivity: "base", numeric: true })))
        .map((x) => x.i),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dict.abbrevs.length, sortTick],
  );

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
      onChange(d);
      resort();
      setStatus(`가져왔다: 약어 ${d.abbrevs.length}개, 간단 템플릿 ${d.snippets.length}개.`);
    } catch (err) {
      setStatus(`가져오지 못했다: ${(err as Error).message}`);
    }
  };

  return (
    <div className="dict">
      <div className="dict-bar">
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
        <button
          type="button"
          title="기본 사전에 있는데 지금 사전에 없는 약어·간단 템플릿만 뒤에 덧붙인다. 고친 것은 그대로 둔다."
          onClick={() => {
            const m = mergeDefaults(dict);
            if (m.abbrevs + m.snippets === 0) setStatus("기본 약어·간단 템플릿이 이미 모두 있다.");
            else {
              onChange(m.dict);
              resort();
              setStatus(`기본 사전에서 약어 ${m.abbrevs}개, 간단 템플릿 ${m.snippets}개를 덧붙였다.`);
            }
          }}
        >
          기본 약어 합치기
        </button>
        <button
          type="button"
          className="ghost"
          onClick={() => {
            if (window.confirm("사전을 처음 기본값으로 되돌릴까? 지금 사전은 사라진다(먼저 내보내 두면 안전하다).")) {
              onChange(structuredClone(DEFAULT_DICT));
              resort();
              setStatus("기본 사전으로 되돌렸다.");
            }
          }}
        >
          기본값으로
        </button>
        <span className="dim">고치는 즉시 이 브라우저에 저장된다. 사전에는 환자 정보를 넣지 않는다.</span>
      </div>
      {status && <div className="banner ok">{status}</div>}
      {problems.length > 0 && (
        <div className="banner warn">
          {problems.map((p) => (
            <div key={p}>{p}</div>
          ))}
        </div>
      )}

      <details className="dict-sec" onToggle={(e) => e.currentTarget.open && resort()}>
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
        <button type="button" className="mini add" onClick={() => onChange({ ...dict, abbrevs: [...dict.abbrevs, { key: "", text: "" }] })}>
          + 약어 추가
        </button>
      </details>

      <details className="dict-sec">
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
          <b>항상 보임</b> 간단 템플릿 줄의 <b>왼쪽</b>이나 <b>오른쪽</b>을 누르면 그 내용이 노트패드 아래 두 칸에 늘 들어 있다. 거기서 고쳐 써도 여기의 본문은 바뀌지 않는다. 다시 누르면 내려간다.
          {" 지금: "}
          {pinned.map((q, n) => (
            <span key={n} className={q ? "quick-now" : "quick-now empty"}>
              {PINNED_LABELS[n]} {q ? `;${q}` : "비어 있음"}
            </span>
          ))}
        </p>
        {dict.snippets.map((s, i) => {
          const open = openSnips.has(i);
          // 같은 이름이 둘이면 위의 것이 쓰이므로, 단추 표시도 위의 것에만 켠다.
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
                  {pinned.map((q, n) => {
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
                              ? `노트패드 아래 ${PINNED_LABELS[n]} 칸에서 내린다`
                              : `노트패드 아래 ${PINNED_LABELS[n]} 칸에 늘 띄운다${q ? ` (지금은 ;${q})` : ""}`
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
        <button
          type="button"
          className="mini add"
          onClick={() => {
            // 새 간단 템플릿은 바로 쓸 수 있게 펼쳐서 넣는다.
            setOpenSnips((prev) => new Set(prev).add(dict.snippets.length));
            onChange({ ...dict, snippets: [...dict.snippets, { name: "", body: "" }] });
          }}
        >
          + 간단 템플릿 추가
        </button>
      </details>
    </div>
  );
}
