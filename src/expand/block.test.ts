import { describe, expect, it } from "vitest";
import type { Row } from "./block.ts";
import { blockSegs, blockText, cornerAt, moveCorner, pasteLines, replaceBlock } from "./block.ts";
import { applyEdit } from "./engine.ts";

/** 영문 10px, 한글 20px 너비로 늘어놓은 줄들. */
function layout(text: string): Row[] {
  let pos = 0;
  return text.split("\n").map((line, i) => {
    let x = 0;
    const stops = [{ pos, x }];
    for (const c of line) {
      pos += c.length;
      x += /[가-힣]/.test(c) ? 20 : 10;
      stops.push({ pos, x });
    }
    pos += 1;
    return { top: i * 20, height: 20, stops };
  });
}
const T = "Na 140 x\nK  4.1 y\nCl 101 z";
const segs = (text: string, r1: number, x1: number, r2: number, x2: number) => blockSegs(layout(text), { row: r1, x: x1 }, { row: r2, x: x2 });

describe("열 블록", () => {
  it("줄마다 같은 가로 범위를 고른다. 어느 모서리에서 시작해도 같다", () => {
    expect(blockText(T, segs(T, 0, 30, 2, 60))).toBe("140\n4.1\n101");
    expect(segs(T, 2, 60, 0, 30)).toEqual(segs(T, 0, 30, 2, 60));
    expect(segs(T, 2, 30, 0, 60)).toEqual(segs(T, 0, 30, 2, 60));
  });
  it("한글이 섞여도 화면의 가로 위치로 맞춘다", () => {
    const t = "혈압 120\nabcd 130";
    expect(blockText(t, segs(t, 0, 50, 1, 80))).toBe("120\n130");
  });
  it("짧은 줄은 빈 줄로 남긴다", () => {
    const t = "abcdef\nab\n\nabcdef";
    expect(blockText(t, segs(t, 0, 30, 3, 50))).toBe("de\n\n\nde");
  });
  it("지우면 고른 열만 없어지고 커서는 첫 줄에 온다", () => {
    const e = replaceBlock(T, segs(T, 0, 20, 2, 60));
    expect(applyEdit(T, e)).toBe("Na x\nK  y\nCl z");
    expect(e.select).toEqual([2, 2]);
  });
  it("줄마다 다른 글로 바꾸고, 너비가 없는 블록에는 끼워 넣는다", () => {
    expect(applyEdit(T, replaceBlock(T, segs(T, 0, 30, 2, 60), ["1", "2", "3"]))).toBe("Na 1 x\nK  2 y\nCl 3 z");
    expect(applyEdit("a\nb", replaceBlock("a\nb", segs("a\nb", 0, 0, 1, 0), ["- ", "- "]))).toBe("- a\n- b");
  });
  it("두 글자 자리를 쓰는 글자(그림 문자)를 쪼개지 않는다", () => {
    const t = "a😀b\nabcd";
    expect(applyEdit(t, replaceBlock(t, segs(t, 0, 10, 1, 20)))).toBe("ab\nacd");
  });
});

describe("열 블록 붙여 넣기", () => {
  it("한 줄은 모든 줄에, 줄 수가 같으면 한 줄씩, 다르면 null", () => {
    expect(pasteLines("- ", 3)).toEqual(["- ", "- ", "- "]);
    expect(pasteLines("1\r\n2\r\n3\r\n", 3)).toEqual(["1", "2", "3"]);
    expect(pasteLines("1\n2\n", 3)).toEqual(["1", "2", ""]);
    expect(pasteLines("1\n2", 3)).toBeNull();
  });
});

describe("모서리 옮기기", () => {
  const rows = layout("ab가\na");
  it("글자 하나씩, 줄 끝을 지나면 빈칸 너비씩 간다", () => {
    expect(moveCorner(rows, { row: 0, x: 20 }, "right", 10, 100).x).toBe(40);
    expect(moveCorner(rows, { row: 0, x: 40 }, "left", 10, 100).x).toBe(20);
    expect(moveCorner(rows, { row: 1, x: 10 }, "right", 10, 100).x).toBe(20);
    expect(moveCorner(rows, { row: 1, x: 25 }, "left", 10, 100).x).toBe(15);
    expect(moveCorner(rows, { row: 1, x: 100 }, "right", 10, 100).x).toBe(100);
    expect(moveCorner(rows, { row: 0, x: 0 }, "left", 10, 100).x).toBe(0);
  });
  it("위아래로는 가로 위치를 지키고 처음·마지막 줄에서 멈춘다", () => {
    expect(moveCorner(rows, { row: 0, x: 40 }, "down", 10, 100)).toEqual({ row: 1, x: 40 });
    expect(moveCorner(rows, { row: 1, x: 40 }, "down", 10, 100).row).toBe(1);
    expect(moveCorner(rows, { row: 0, x: 40 }, "up", 10, 100).row).toBe(0);
  });
  it("접힌 줄의 경계는 아랫줄 맨 앞이다", () => {
    const wrapped: Row[] = [
      { top: 0, height: 20, stops: [{ pos: 0, x: 0 }, { pos: 1, x: 10 }] },
      { top: 20, height: 20, stops: [{ pos: 1, x: 0 }, { pos: 2, x: 10 }] },
    ];
    expect(cornerAt(wrapped, 1)).toEqual({ row: 1, x: 0 });
  });
});
