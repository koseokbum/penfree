import { useRef, useState } from "react";
import type { Dict } from "../expand/engine.ts";
import { dictProblems } from "../expand/engine.ts";
import { DEFAULT_DICT } from "../dict/defaults.ts";
import { exportDict, parseDict } from "../dict/store.ts";

/** 사전(약어·스니펫) 편집. 고치는 즉시 저장된다(App이 localStorage에 쓴다). */
export function DictEditor({ dict, onChange }: { dict: Dict; onChange: (d: Dict) => void }) {
  const [status, setStatus] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const problems = dictProblems(dict);

  const setAbbrev = (i: number, k: "key" | "text", v: string) =>
    onChange({ ...dict, abbrevs: dict.abbrevs.map((a, j) => (j === i ? { ...a, [k]: k === "key" ? v.trim() : v } : a)) });
  const setSnippet = (i: number, k: "name" | "body", v: string) =>
    onChange({ ...dict, snippets: dict.snippets.map((s, j) => (j === i ? { ...s, [k]: k === "name" ? v.trim().replace(/^;/, "") : v } : s)) });

  const importFile = async (f: File) => {
    try {
      const d = parseDict(JSON.parse(await f.text()));
      onChange(d);
      setStatus(`가져왔다: 약어 ${d.abbrevs.length}개, 스니펫 ${d.snippets.length}개.`);
    } catch (err) {
      setStatus(`가져오지 못했다: ${(err as Error).message}`);
    }
  };

  return (
    <div className="dict">
      <div className="dict-bar">
        <button type="button" onClick={() => exportDict(dict)}>JSON 내보내기</button>
        <button type="button" onClick={() => file.current?.click()}>JSON 가져오기</button>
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
          className="ghost"
          onClick={() => {
            if (window.confirm("사전을 처음 기본값으로 되돌릴까? 지금 사전은 사라진다(먼저 내보내 두면 안전하다).")) {
              onChange(structuredClone(DEFAULT_DICT));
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

      <section className="dict-sec">
        <h2>약어 <small>{dict.abbrevs.length}개 · 대소문자를 가리지 않는다(LEV·lev) · 단어 경계에서 풀린다</small></h2>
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
            {dict.abbrevs.map((a, i) => (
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
            ))}
          </tbody>
        </table>
        <button type="button" className="mini add" onClick={() => onChange({ ...dict, abbrevs: [...dict.abbrevs, { key: "", text: "" }] })}>
          + 약어 추가
        </button>
      </section>

      <section className="dict-sec">
        <h2>스니펫 <small>;이름 다음 Tab · «힌트»는 채울 칸 · {"{today}"}는 오늘 날짜</small></h2>
        {dict.snippets.map((s, i) => (
          <div className="snip" key={i}>
            <div className="snip-head">
              <span className="semi">;</span>
              <input className="k" value={s.name} placeholder="이름" onChange={(e) => setSnippet(i, "name", e.target.value)} />
              <button type="button" className="mini" onClick={() => onChange({ ...dict, snippets: dict.snippets.filter((_, j) => j !== i) })}>
                삭제
              </button>
            </div>
            <textarea
              className="snip-body"
              value={s.body}
              rows={Math.max(3, s.body.split("\n").length)}
              spellCheck={false}
              onChange={(e) => setSnippet(i, "body", e.target.value)}
            />
          </div>
        ))}
        <button type="button" className="mini add" onClick={() => onChange({ ...dict, snippets: [...dict.snippets, { name: "", body: "" }] })}>
          + 스니펫 추가
        </button>
      </section>
    </div>
  );
}
