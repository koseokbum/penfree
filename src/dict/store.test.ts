import { describe, expect, it } from "vitest";
import type { Dict } from "../expand/engine.ts";
import { planExpansion } from "../expand/engine.ts";
import { DEFAULT_DICT } from "./defaults.ts";
import { PINNED_LABELS, mergeDefaults, parseDict, pinnedOf, quickOf, replaceSlotName, togglePinned, toggleQuick } from "./store.ts";

const NOW = "2026-12-18";
const type = (word: string, trig = " ", d: Dict = DEFAULT_DICT) => {
  const e = planExpansion(word, word.length, trig, d, NOW);
  return e ? e.insert : word + trig;
};

describe("기본 사전", () => {
  it("약어 107개와 간단 템플릿 7개", () => {
    expect(DEFAULT_DICT.abbrevs).toHaveLength(107);
    expect(DEFAULT_DICT.snippets.map((x) => x.name)).toEqual(["soap", "hpi", "sz", "nex", "coma", "ha", "syncope"]);
  });
  it(";coma에는 Tab만으로 확정되는 정상값 칸이 없다", () => {
    const body = DEFAULT_DICT.snippets.find((x) => x.name === "coma")!.body;
    expect(body).toContain("GCS");
    expect(body).not.toContain("«=");
  });
  it.each(["ha", "syncope"])(";%s의 기본값은 모두 미확인이다", (name) => {
    const body = DEFAULT_DICT.snippets.find((x) => x.name === name)!.body;
    expect(new Set(body.match(/«=[^»]*»/g))).toEqual(new Set(["«=미확인»"]));
  });
  it("약어를 풀어 쓴다", () => {
    expect(type("LEV")).toBe("levetiracetam ");
    expect(type("HTN")).toBe("hypertension ");
    expect(type("dm,")).toBe("diabetes mellitus, ");
    expect(type("s/p")).toBe("status post ");
    expect(type("N/V")).toBe("nausea/vomiting ");
    expect(type("se")).toBe("status epilepticus ");
  });
  it("lnt 뒤에는 빈칸이 하나만 생긴다", () => {
    expect(type("lnt")).toBe("last normal time: ");
  });
  it("소문자가 영어 낱말·단위인 약어는 대문자일 때만 푼다", () => {
    expect(type("CC")).toBe("chief complaint ");
    expect(type("cc")).toBe("cc ");
    expect(type("mg")).toBe("mg ");
    expect(type("age")).toBe("age ");
    expect(type("MG")).toBe("myasthenia gravis ");
  });
  it("흔한 한글 낱말은 약어로 읽지 않는다", () => {
    for (const w of ["암", "긴", "이", "그", "수", "후", "전", "약", "등"]) expect(type(w)).toBe(w + " ");
  });
  it("키가 겹치지 않는다", () => {
    const keys = DEFAULT_DICT.abbrevs.map((a) => a.key.toLowerCase());
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("간단 템플릿 단추", () => {
  const base: Dict = { version: 1, abbrevs: [], snippets: [{ name: "soap", body: "" }, { name: "nex", body: "" }] };
  it("정한 적이 없으면 여섯 칸이 모두 비어 있다", () => {
    expect(quickOf(base)).toEqual(["", "", "", "", "", ""]);
  });
  it("칸에 올리고, 같은 칸을 다시 누르면 내린다", () => {
    const d = toggleQuick(base, 1, "soap");
    expect(quickOf(d)).toEqual(["", "soap", "", "", "", ""]);
    expect(quickOf(toggleQuick(d, 1, "soap"))).toEqual(["", "", "", "", "", ""]);
  });
  it("다른 칸으로 옮기면 앞의 칸은 비고, 있던 것은 밀려난다", () => {
    const d = toggleQuick(toggleQuick(base, 0, "soap"), 3, "nex");
    expect(quickOf(toggleQuick(d, 3, "soap"))).toEqual(["", "", "", "soap", "", ""]);
  });
  it("내보낸 JSON에서 다시 읽는다", () => {
    const d = toggleQuick(base, 2, "nex");
    expect(quickOf(parseDict(JSON.parse(JSON.stringify(d))))).toEqual(["", "", "nex", "", "", ""]);
    expect(parseDict(JSON.parse(JSON.stringify(base))).quick).toBeUndefined();
  });
});

describe("항상 보임", () => {
  it("탭이 없던 때의 [왼쪽, 오른쪽]은 1번 탭으로 읽고, 2번 탭도 저장한다", () => {
    const old = parseDict({ version: 1, abbrevs: [], snippets: [], pinned: ["no", "stable"] });
    expect(PINNED_LABELS.map((l, i) => l + " " + pinnedOf(old)[i])).toEqual(["왼쪽1번 no", "오른쪽1번 stable", "왼쪽2번 ", "오른쪽2번 "]);
    const d = togglePinned(old, PINNED_LABELS.indexOf("왼쪽2번"), "nex");
    expect(pinnedOf(parseDict(JSON.parse(JSON.stringify(d))))).toEqual(["no", "stable", "nex", ""]);
  });
  const base: Dict = { version: 1, abbrevs: [], snippets: [{ name: "soap", body: "" }, { name: "nex", body: "" }] };
  it("정한 적이 없으면 두 칸이 비어 있고, 누르면 띄우고 다시 누르면 내린다", () => {
    expect(pinnedOf(base)).toEqual(["", "", "", ""]);
    const d = togglePinned(base, 1, "nex");
    expect(pinnedOf(d)).toEqual(["", "nex", "", ""]);
    expect(pinnedOf(togglePinned(d, 0, "nex"))).toEqual(["nex", "", "", ""]);
    expect(pinnedOf(togglePinned(d, 1, "nex"))).toEqual(["", "", "", ""]);
  });
  it("내보낸 JSON에서 다시 읽고, 옛 사전에는 없어도 된다", () => {
    const d = togglePinned(base, 0, "soap");
    expect(pinnedOf(parseDict(JSON.parse(JSON.stringify(d))))).toEqual(["soap", "", "", ""]);
    expect(parseDict(JSON.parse(JSON.stringify(base))).pinned).toBeUndefined();
  });
  it("간단 템플릿 이름을 바꾸거나 지우면 단추와 함께 따라간다", () => {
    const d = toggleQuick(togglePinned(base, 0, "soap"), 2, "soap");
    const r = replaceSlotName(d, "soap", "s2");
    expect([pinnedOf(r)[0], quickOf(r)[2]]).toEqual(["s2", "s2"]);
    expect(pinnedOf(replaceSlotName(d, "soap", ""))).toEqual(["", "", "", ""]);
    expect(replaceSlotName(base, "soap", "s2")).toEqual(base);
  });
});

describe("기본 약어 합치기", () => {
  it("없는 것만 덧붙이고 고친 것은 그대로 둔다", () => {
    const mine: Dict = { version: 1, abbrevs: [{ key: "htn", text: "고혈압" }, { key: "XY", text: "내 약어" }], snippets: [{ name: "soap", body: "내 양식" }] };
    const m = mergeDefaults(mine);
    expect(m.abbrevs).toBe(DEFAULT_DICT.abbrevs.length - 1);
    expect(m.snippets).toBe(DEFAULT_DICT.snippets.length - 1);
    expect(m.dict.abbrevs[0]).toEqual({ key: "htn", text: "고혈압" });
    expect(m.dict.snippets.find((s) => s.name === "soap")!.body).toBe("내 양식");
    expect(mergeDefaults(m.dict).abbrevs).toBe(0);
  });
});
