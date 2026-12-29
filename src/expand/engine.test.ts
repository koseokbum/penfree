import { describe, expect, it } from "vitest";
import { DEFAULT_DICT } from "../dict/defaults.ts";
import type { Dict, Edit } from "./engine.ts";
import { acceptDefault, applyEdit, candidates, countFields, deleteLines, moveLines, dictProblems, nextField, planExpansion, prevField, revertEdit } from "./engine.ts";

const NOW = "2026-12-18";
const dict: Dict = DEFAULT_DICT;

/** text 끝에서 trigger를 친 결과. 확장이 없으면 trigger를 그냥 붙인다(브라우저 기본 동작). */
function type(text: string, trigger: string, d: Dict = dict): { out: string; edit: Edit | null } {
  const edit = planExpansion(text, text.length, trigger, d, NOW);
  return { out: edit ? applyEdit(text, edit) : text + (trigger === "\t" ? "" : trigger), edit };
}

describe("시각", () => {
  it("HH:MM은 N시 N분", () => {
    expect(type("내원 13:40", " ").out).toBe("내원 13시 40분 ");
    expect(type("09:05", "\n").out).toBe("9시 5분\n");
    expect(type("0:30", " ").out).toBe("0시 30분 ");
    expect(type("23:59", " ").out).toBe("23시 59분 ");
  });
  it("정각은 N시", () => {
    expect(type("13:00", " ").out).toBe("13시 ");
  });
  it("뒤에 붙은 구두점은 그대로 둔다", () => {
    expect(type("(13:40)", " ").out).toBe("(13시 40분) ");
    expect(type("13:40,", " ").out).toBe("13시 40분, ");
  });
  it("시각이 아니면 그대로", () => {
    expect(type("24:00", " ").edit).toBeNull();
    expect(type("13:60", " ").edit).toBeNull();
    expect(type("2:1", " ").edit).toBeNull(); // 비율: 분이 두 자리가 아니다
    expect(type("13:4", " ").edit).toBeNull();
    expect(type("113:40", " ").edit).toBeNull();
    expect(type("13:40:15", " ").edit).toBeNull();
  });
  it(": 를 치는 순간에는 앞 숫자를 바꾸지 않는다", () => {
    expect(type("13", ":").edit).toBeNull();
  });
  it("푼 뒤 Backspace로 되돌릴 수 있고, 한글 자판 신호를 보낸다", () => {
    const e = planExpansion("13:40", 5, " ", dict, NOW)!;
    expect(e.korean).toBe(true);
    expect(applyEdit("13시 40분 ", revertEdit(e))).toBe("13:40 ");
  });
});

describe("날짜", () => {
  it("t는 오늘 날짜", () => {
    expect(type("내원일 t", " ").out).toBe("내원일 2026-12-18 ");
    expect(type("t", "\n").out).toBe("2026-12-18\n");
  });
  it("T, at, .는 그대로", () => {
    expect(type("T", " ").out).toBe("T ");
    expect(type("at", " ").out).toBe("at ");
    expect(type("", ".").out).toBe(".");
  });
  it("d·dd·ddd는 1·2·3일 전", () => {
    expect(type("d", " ").out).toBe("2026-12-17 ");
    expect(type("dd", " ").out).toBe("2026-12-16 ");
    expect(type("ddd", ".").out).toBe("2026-12-15.");
    expect(type("dddd", " ").out).toBe("dddd ");
    expect(type("D", " ").out).toBe("D ");
    expect(type("d0", " ").out).toBe("d0 ");
  });
  it("dN은 N일 (기간)", () => {
    expect(type("d5", " ").out).toBe("5일 ");
    expect(type("약 d10", ",").out).toBe("약 10일,");
    expect(type("ㅇ3", " ").out).toBe("3일 ");
    expect(type("d100", " ").out).toBe("d100 ");
    expect(type("ㅇㅇ", " ").out).toBe("2026-12-16 ");
  });
  it("d는 달·해가 바뀌는 것을 맞춘다", () => {
    expect(planExpansion("dd", 2, " ", dict, "2027-01-01")!.insert).toBe("2026-12-30 ");
    expect(planExpansion("d", 1, " ", dict, "2028-03-01")!.insert).toBe("2028-02-29 ");
  });
  it("y·yy·yyy·yN은 N년", () => {
    expect(type("y", " ").out).toBe("1년 ");
    expect(type("yy", " ").out).toBe("2년 ");
    expect(type("약 yyy", ",").out).toBe("약 3년,");
    expect(type("y10", " ").out).toBe("10년 ");
    expect(type("ㅛ5", " ").out).toBe("5년 ");
    for (const w of ["yyyy", "y0", "Y", "say", "yes"]) expect(type(w, " ").out).toBe(w + " ");
    expect(type("나이 3 y", " ").out).toBe("나이 3 y ");
  });
  it("m·mm·mmm·mN은 N개월", () => {
    expect(type("m", " ").out).toBe("1개월 ");
    expect(type("mm", " ").out).toBe("2개월 ");
    expect(type("약 mmm", ",").out).toBe("약 3개월,");
    expect(type("m5", " ").out).toBe("5개월 ");
    expect(type("m12", "\t").out).toBe("12개월");
    expect(type("(m24", ")").out).toBe("(24개월)");
  });
  it("w·ww·www·wN은 N주", () => {
    expect(type("w", " ").out).toBe("1주 ");
    expect(type("ww", " ").out).toBe("2주 ");
    expect(type("약 www", ",").out).toBe("약 3주,");
    expect(type("w6", " ").out).toBe("6주 ");
    expect(type("(w12", ")").out).toBe("(12주)");
    expect(type("ㅈㅈ", " ").out).toBe("2주 ");
    expect(type("ㅈ4", "\t").out).toBe("4주");
  });
  it("w 꼴이 아니거나 숫자 뒤의 단위는 그대로", () => {
    for (const w of ["wwww", "w0", "w100", "W", "we", "was"]) expect(type(w, " ").out).toBe(w + " ");
    expect(type("임신 2 w", " ").out).toBe("임신 2 w ");
  });
  it("m 꼴이 아니거나 숫자 뒤의 길이 단위는 그대로", () => {
    expect(type("mmmm", " ").out).toBe("mmmm ");
    expect(type("m0", " ").out).toBe("m0 ");
    expect(type("m100", " ").out).toBe("m100 ");
    expect(type("M", " ").out).toBe("M ");
    expect(type("mg", " ").out).toBe("mg ");
    expect(type("3 mm", " ").out).toBe("3 mm ");
    expect(type("1.5 m", " ").out).toBe("1.5 m ");
    expect(type("5mm 병변, 3 mm", ".").out).toBe("5mm 병변, 3 mm.");
    expect(type("발병 mm", " ").out).toBe("발병 2개월 ");
  });
  it("4자리 숫자는 올해 날짜", () => {
    expect(type("1205", " ").out).toBe("2026-12-05 ");
    expect(type("0515", ",").out).toBe("2026-05-15,");
    expect(planExpansion("0229", 4, " ", dict, "2028-01-10")!.insert).toBe("2028-02-29 ");
  });
  it("6자리·8자리 숫자", () => {
    expect(type("261205", " ").out).toBe("2026-12-05 ");
    expect(type("20261205", ".").out).toBe("2026-12-05.");
    expect(type("(250323", ")").out).toBe("(2025-03-23)");
    expect(type("991231", " ").out).toBe("1999-12-31 ");
  });
  it("날짜가 아닌 숫자는 그대로", () => {
    expect(type("261332", " ").out).toBe("261332 ");
    expect(type("1000", " ").out).toBe("1000 ");
    expect(type("1232", " ").out).toBe("1232 ");
    expect(type("0230", " ").out).toBe("0230 ");
    expect(type("12345", " ").out).toBe("12345 ");
    expect(type("010-1234-5678", " ").out).toBe("010-1234-5678 ");
    expect(type("1234567", " ").out).toBe("1234567 ");
  });
});

describe("약어", () => {
  it("대소문자를 가리지 않는다", () => {
    expect(type("LEV", " ").out).toBe("levetiracetam ");
    expect(type("LEV 500 mg, LTG", ",").out).toBe("LEV 500 mg, lamotrigine,");
    expect(type("lev", " ").out).toBe("levetiracetam ");
    expect(type("Lev", " ").out).toBe("levetiracetam ");
    expect(type("(vpa", ")").out).toBe("(valproate)");
    expect(type("LEVEL", " ").out).toBe("LEVEL ");
    expect(type("level", " ").out).toBe("level ");
  });
  it("대소문자 구분을 켠 약어는 꼭 같을 때만", () => {
    const d: Dict = { version: 1, abbrevs: [{ key: "PER", text: "perampanel", exact: true }], snippets: [] };
    expect(type("PER", " ", d).out).toBe("perampanel ");
    expect(type("1 tab per", " ", d).out).toBe("1 tab per ");
    expect(type("ㅔㄷㄱ", " ", d).out).toBe("perampanel ");
  });
  it("대소문자가 꼭 같은 것을 먼저 찾는다", () => {
    const d: Dict = { version: 1, abbrevs: [{ key: "ms", text: "msec" }, { key: "MS", text: "multiple sclerosis", exact: true }], snippets: [] };
    expect(type("MS", " ", d).out).toBe("multiple sclerosis ");
    expect(type("ms", " ", d).out).toBe("msec ");
    expect(type("Ms", " ", d).out).toBe("msec ");
  });
  it("뒤에 붙은 구두점과 여는 괄호", () => {
    expect(type("LEV,", " ").out).toBe("levetiracetam, ");
    expect(type("(VPA", ")").out).toBe("(valproate)");
  });
  it("Tab도 약어를 풀지만 글자는 넣지 않는다", () => {
    expect(type("CBZ", "\t").out).toBe("carbamazepine");
  });
  it("트리거가 아닌 글자에는 풀지 않는다", () => {
    expect(planExpansion("LEV", 3, "a", dict, NOW)).toBeNull();
    expect(planExpansion("LEV", 3, "-", dict, NOW)).toBeNull();
  });
  it("커서가 가운데 있어도 커서 앞 단어만 본다", () => {
    const text = "LEV 뒤";
    const e = planExpansion(text, 3, " ", dict, NOW)!;
    expect(applyEdit(text, e)).toBe("levetiracetam  뒤");
    expect(e.select).toEqual([14, 14]);
  });
});

describe("간단 템플릿", () => {
  it(";soap + Tab, 첫 칸 선택", () => {
    const { out, edit } = type("경과\n;soap", "\t");
    expect(out).toBe("경과\nS: «주관적 호소»\nO: «진찰·검사 소견»\nA: «평가»\nP: «계획»");
    expect(out.slice(...edit!.select)).toBe("«주관적 호소»");
  });
  it("Tab으로 다음 칸, Shift+Tab으로 이전 칸", () => {
    const { out, edit } = type(";soap", "\t");
    const second = nextField(out, edit!.select[1])!;
    expect(out.slice(...second)).toBe("«진찰·검사 소견»");
    expect(out.slice(...prevField(out, second[0])!)).toBe("«주관적 호소»");
    expect(countFields(out)).toBe(4);
  });
  it("기본값 칸 «=값»은 Tab으로 확정하고 다음 칸으로", () => {
    const d: Dict = { ...dict, snippets: [{ name: "ex", body: "[Exam]\nM/S «=alert»\nattention : «=intact»" }] };
    const { out, edit } = type(";ex", "\t", d);
    expect(out.slice(...edit!.select)).toBe("«=alert»");
    const a = acceptDefault(out, ...edit!.select)!;
    const out2 = applyEdit(out, a);
    expect(out2.startsWith("[Exam]\nM/S alert\n")).toBe(true);
    expect(out2.slice(...a.select)).toBe("«=intact»");
    // 마지막 칸을 확정하면 커서는 값 뒤
    const t = "x («=-»)";
    const b = acceptDefault(t, 3, 7)!;
    expect(applyEdit(t, b)).toBe("x (-)");
    expect(b.select).toEqual([4, 4]);
  });
  it("본문의 <<힌트>>·<<=값>>은 «힌트»·«=값» 칸이 된다", () => {
    const d: Dict = { ...dict, snippets: [{ name: "t1", body: "M/S <<=alert>>\nC.C.: <<주 호소>>\na << b" }] };
    const { out, edit } = type(";t1", "\t", d);
    expect(out).toBe("M/S «=alert»\nC.C.: «주 호소»\na << b");
    expect(out.slice(...edit!.select)).toBe("«=alert»");
  });
  it("힌트 칸 «…»은 Tab으로 확정하지 않는다", () => {
    expect(acceptDefault("S: «주관적 호소»", 3, 11)).toBeNull();
  });
  it("{today}는 오늘 날짜", () => {
    expect(type(";hpi", "\t").out.split("\n")[0]).toBe("[HPI] (2026-12-18)");
  });
  it("스페이스로는 간단 템플릿을 넣지 않고, 없는 이름은 그대로", () => {
    expect(type(";soap", " ").out).toBe(";soap ");
    expect(type(";nope", "\t").edit).toBeNull();
  });
});

describe("되돌리기", () => {
  it("확장 직후 되돌리면 원래 친 글자", () => {
    const text = "LEV";
    const e = planExpansion(text, 3, " ", dict, NOW)!;
    const after = applyEdit(text, e);
    const r = revertEdit(e);
    expect(applyEdit(after, r)).toBe("LEV ");
    expect(r.select).toEqual([4, 4]);
  });
  it("간단 템플릿 되돌리기", () => {
    const e = planExpansion(";sz", 3, "\t", dict, NOW)!;
    expect(applyEdit(applyEdit(";sz", e), revertEdit(e))).toBe(";sz");
  });
});

describe("후보와 사전 점검", () => {
  it("앞 두 글자부터 약어 후보", () => {
    expect(candidates("L", dict)).toEqual([]);
    expect(candidates("LE", dict).map((c) => c.insert)).toEqual(["levetiracetam"]);
    expect(candidates("le", dict).map((c) => c.insert)).toEqual(["levetiracetam"]);
    expect(candidates("P", dict)).toEqual([]);
    expect(candidates("PH", dict).map((c) => c.insert)).toEqual(["phenytoin", "past history"]);
    expect(candidates(";", dict).map((c) => c.label)).toEqual([";soap", ";hpi", ";sz", ";nex", ";coma", ";ha", ";syncope"]);
  });
  it("기본 사전은 알릴 문제가 없다", () => {
    expect(dictProblems(dict)).toEqual([]);
    expect(dictProblems({ ...dict, abbrevs: [{ key: "PER", text: "perampanel" }] })[0]).toContain("PER");
  });
  it("겹치는 키, 빈 키, 날짜와 겹치는 키를 알린다", () => {
    const bad: Dict = {
      version: 1,
      abbrevs: [{ key: "LEV", text: "a" }, { key: "LEV", text: "b" }, { key: "", text: "c" }, { key: "t", text: "d" }, { key: "dd", text: "e" }],
      snippets: [],
    };
    expect(dictProblems(bad)).toHaveLength(3);
    // 겹치면 위의 것이 쓰이고, t는 날짜가 먼저다.
    expect(type("LEV", " ", bad).out).toBe("a ");
    expect(type("t", " ", bad).out).toBe("2026-12-18 ");
    expect(type("dd", " ", bad).out).toBe("2026-12-16 ");
  });
});

import { detectLayout } from "./ime.ts";
import type { KeyInfo } from "./ime.ts";

describe("자판 짐작", () => {
  const k = (key: string, code: string, extra: Partial<KeyInfo> = {}): KeyInfo => ({ key, code, keyCode: 0, isComposing: false, ...extra });
  it("Windows 한글 상태: 글자 키가 Process / 229", () => {
    expect(detectLayout(k("Process", "KeyL", { keyCode: 229 }), null)).toBe("ko");
    expect(detectLayout(k("ㅣ", "KeyL"), "en")).toBe("ko");
  });
  it("영문 상태: 영문 글자", () => {
    expect(detectLayout(k("l", "KeyL"), "ko")).toBe("en");
    expect(detectLayout(k("L", "KeyL"), null)).toBe("en");
  });
  it("숫자·스페이스·단축키로는 바꾸지 않는다", () => {
    expect(detectLayout(k("1", "Digit1"), "ko")).toBe("ko");
    expect(detectLayout(k(" ", "Space"), "en")).toBe("en");
    expect(detectLayout(k("c", "KeyC", { ctrlKey: true }), "ko")).toBe("ko");
    expect(detectLayout(k("1", "Digit1"), null)).toBeNull();
  });
  it("한/영 키는 아는 상태를 뒤집는다", () => {
    expect(detectLayout(k("HangulMode", "Lang1"), "en")).toBe("ko");
    expect(detectLayout(k("HangulMode", "AltRight"), "ko")).toBe("en");
    expect(detectLayout(k("HangulMode", "AltRight"), null)).toBeNull();
  });
});

describe("한글 자판으로 돌리라는 표시", () => {
  it("날짜·기간을 풀면 korean, 약어·간단 템플릿은 아니다", () => {
    for (const w of ["t", "d", "ddd", "d2", "w", "m3", "yy", "1205", "261205", "ㅇ2"]) expect(type(w, " ").edit?.korean).toBe(true);
    expect(type("LEV", " ").edit?.korean).toBeUndefined();
    expect(type(";soap", "\t").edit?.korean).toBeUndefined();
    expect(revertEdit(type("d2", " ").edit!).korean).toBeUndefined();
  });
});

describe("한글 자판으로 친 약어·날짜", () => {
  // 두벌식 한글 상태에서 그 영문 키를 치면 입력기가 만드는 글자.
  it("날짜", () => {
    expect(type("ㅅ", " ").out).toBe("2026-12-18 ");
    expect(type("ㅛㅛ", " ").out).toBe("2년 ");
    expect(type("ㅡㅡㅡ", ",").out).toBe("3개월,");
    expect(type("ㅡ5", " ").out).toBe("5개월 ");
    expect(type("병변 3 ㅡㅡ", " ").out).toBe("병변 3 ㅡㅡ ");
  });
  it("약어는 대소문자를 가리지 않는다", () => {
    expect(type("ㅣㄷㅍ", " ").out).toBe("levetiracetam ");
    expect(type("ㅣㅅㅎ", "\t").out).toBe("lamotrigine");
    expect(type("펨", " ").out).toBe("valproate ");
    expect(type("츜", " ").out).toBe("carbamazepine ");
  });
  it("간단 템플릿", () => {
    const { out } = type(";내메", "\t");
    expect(out.startsWith("S: «주관적 호소»")).toBe(true);
  });
  it("보통 한글 단어는 그대로", () => {
    for (const w of ["환자", "발작", "두통", "없음", "약", "결과", "ㅋㅋ"]) expect(type(w, " ").out).toBe(w + " ");
  });
  it("사전 키가 한글이면 그대로 맞춘다", () => {
    const d: Dict = { version: 1, abbrevs: [{ key: "뇌전", text: "뇌전증" }], snippets: [] };
    expect(type("뇌전", " ", d).out).toBe("뇌전증 ");
  });
});

describe("줄 지우기 (Ctrl+Shift+K)", () => {
  const del = (text: string, s: number, e = s) => {
    const x = deleteLines(text, s, e)!;
    return { out: applyEdit(text, x), caret: x.select[0] };
  };
  it("커서가 있는 줄을 줄바꿈까지 지우고 다음 줄 같은 칸으로 간다", () => {
    expect(del("aaa\nbbbb\ncc", 6)).toEqual({ out: "aaa\ncc", caret: 6 }); // bbbb의 2번째 칸 -> cc 끝(짧으면 줄 끝)
    expect(del("aaa\nbbbb\ncccc", 5)).toEqual({ out: "aaa\ncccc", caret: 5 });
  });
  it("마지막 줄이면 앞 줄바꿈을 지우고 윗줄로 간다", () => {
    expect(del("aaa\nbb", 5)).toEqual({ out: "aaa", caret: 1 });
  });
  it("한 줄뿐이면 다 지운다", () => {
    expect(del("abc", 1)).toEqual({ out: "", caret: 0 });
    expect(deleteLines("", 0, 0)).toBeNull();
  });
  it("선택이 걸친 줄을 모두 지운다. 다음 줄 맨 앞에서 끝난 선택은 그 줄을 남긴다", () => {
    expect(del("a\nb\nc\nd", 2, 5).out).toBe("a\nd");
    expect(del("a\nb\nc", 0, 2).out).toBe("b\nc");
  });
  it("빈 줄도 지운다", () => {
    expect(del("a\n\nb", 2).out).toBe("a\nb");
  });
});

describe("줄 옮기기 (Alt+↑/↓)", () => {
  const mv = (text: string, dir: "up" | "down", s: number, e = s) => {
    const x = moveLines(text, s, e, dir);
    return x ? { out: applyEdit(text, x), sel: x.select } : null;
  };
  it("커서가 있는 줄을 위/아래로 옮기고 커서도 따라간다", () => {
    expect(mv("aa\nbbb\ncc", "up", 4)).toEqual({ out: "bbb\naa\ncc", sel: [1, 1] });
    expect(mv("aa\nbbb\ncc", "down", 4)).toEqual({ out: "aa\ncc\nbbb", sel: [7, 7] });
  });
  it("맨 위 줄은 위로, 맨 아래 줄은 아래로 못 간다", () => {
    expect(mv("aa\nbb", "up", 1)).toBeNull();
    expect(mv("aa\nbb", "down", 4)).toBeNull();
    expect(mv("aa", "down", 0)).toBeNull();
  });
  it("선택이 걸친 줄을 함께 옮긴다. 다음 줄 맨 앞에서 끝난 선택은 그 줄을 빼고 옮긴다", () => {
    expect(mv("a\nb\nc\nd", "up", 2, 5)!.out).toBe("b\nc\na\nd");
    expect(mv("a\nb\nc\nd", "down", 2, 5)!.out).toBe("a\nd\nb\nc");
    expect(mv("a\nb\nc", "down", 0, 2)!.out).toBe("b\na\nc");
  });
  it("빈 줄도 옮긴다", () => {
    expect(mv("a\n\nb", "up", 2)!.out).toBe("\na\nb");
  });
});
