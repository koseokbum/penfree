import { describe, expect, it } from "vitest";
import type { MdNode } from "./markdown.ts";
import { toMarkdown } from "./markdown.ts";

const el = (nodeName: string, ...c: (MdNode | string)[]): MdNode => {
  const childNodes = c.map((x): MdNode => (typeof x === "string" ? { nodeName: "#text", textContent: x, childNodes: [] } : x));
  return { nodeName, childNodes, textContent: childNodes.map((x) => x.textContent).join("") };
};

describe("사용법을 Markdown으로", () => {
  it("제목·문단·겹친 목록", () => {
    const d = el("DIV", el("H1", "사용법"), el("SECTION", el("H2", "1. 순서"), el("H3", "작은 제목"), el("P", "글을\n   쓴다."), el("UL", el("LI", el("B", "추가:"), " 적는다", el("UL", el("LI", el("CODE", "<<힌트>>"), " 빈칸"))))));
    expect(toMarkdown(d)).toBe("# 사용법\n\n## 1. 순서\n\n### 작은 제목\n\n글을 쓴다.\n\n- **추가:** 적는다\n  - `<<힌트>>` 빈칸\n");
  });
  it("표와 빈칸", () => {
    const d = el("TABLE", el("THEAD", el("TR", el("TH", "키"), el("TH", "뜻"))), el("TBODY", el("TR", el("TD", el("KBD", "Tab")), el("TD"))));
    expect(toMarkdown(d)).toBe("| 키 | 뜻 |\n| --- | --- |\n| `Tab` |  |\n");
  });
  it("표 안의 줄바꿈은 <br>로 남긴다", () => {
    expect(toMarkdown(el("P", el("CODE", "LFT"), el("BR"), el("CODE", "Others")))).toBe("`LFT`<br>`Others`\n");
  });
  it("기호로 끝난 굵은 글에 조사가 붙으면 <b>를 쓰고, 물결표는 취소선이 되지 않게 한다", () => {
    expect(toMarkdown(el("P", el("B", "×"), "로 닫고 ", el("B", "복사"), "를 누른다. 1~5번"))).toBe("<b>×</b>로 닫고 **복사**를 누른다. 1\\~5번\n");
  });
});
