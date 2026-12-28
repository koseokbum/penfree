// 열(세로) 블록. 여러 줄에서 같은 가로 범위만 네모나게 고른다. 화면과 떼어 놓은 순수 함수만 둔다.
// textarea는 떨어진 범위 여러 개를 선택하지 못하므로, 화면에서 잰 줄(Row)과 네모의 두 모서리(Corner)로
// 줄마다 고른 범위를 계산한다. 한글과 영문은 너비가 달라서 글자 수가 아니라 화면의 가로 위치(px)로 맞춘다.
import type { Edit } from "./engine.ts";

/** 화면에 보이는 한 줄(긴 줄이 접히면 여러 줄). stops는 커서가 놓일 수 있는 자리와 그 가로 위치. 적어도 하나 있다. */
export interface Row {
  top: number;
  height: number;
  stops: { pos: number; x: number }[];
}
/** 네모의 한 모서리. x는 줄 끝보다 오른쪽일 수도 있다. */
export interface Corner {
  row: number;
  x: number;
}
/** 줄마다 고른 범위 [from, to). 네모가 줄 끝보다 오른쪽이면 from과 to가 모두 줄 끝이다. */
export type Seg = [number, number];
export type Dir = "up" | "down" | "left" | "right";

/** x에 가장 가까운 자리. 마우스로 누를 때 커서가 놓이는 자리와 같다. */
export function nearest(row: Row, x: number): number {
  return row.stops.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).pos;
}

/** pos 자리의 모서리. 접힌 줄의 경계에서는 아랫줄 맨 앞으로 본다. */
export function cornerAt(rows: Row[], pos: number): Corner {
  for (let r = rows.length - 1; r >= 0; r--) {
    const s = rows[r].stops.find((x) => x.pos === pos);
    if (s) return { row: r, x: s.x };
  }
  return { row: 0, x: rows[0].stops[0].x };
}

/** 두 모서리 사이의 줄마다 고른 범위. */
export function blockSegs(rows: Row[], a: Corner, b: Corner): Seg[] {
  const [x1, x2] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  return rows.slice(Math.min(a.row, b.row), Math.max(a.row, b.row) + 1).map((r) => [nearest(r, x1), nearest(r, x2)]);
}

/** 방향키로 모서리를 한 칸 옮긴다. 줄 끝을 지나면 빈칸 너비(space)만큼씩 max까지 간다. */
export function moveCorner(rows: Row[], c: Corner, dir: Dir, space: number, max: number): Corner {
  if (dir === "up") return { ...c, row: Math.max(0, c.row - 1) };
  if (dir === "down") return { ...c, row: Math.min(rows.length - 1, c.row + 1) };
  const xs = rows[c.row].stops.map((s) => s.x);
  const end = xs[xs.length - 1];
  if (dir === "right") return { ...c, x: xs.find((x) => x > c.x + 0.5) ?? Math.max(c.x, Math.min(max, c.x + space)) };
  if (c.x > end + 0.5) return { ...c, x: Math.max(end, c.x - space) };
  return { ...c, x: xs.filter((x) => x < c.x - 0.5).pop() ?? xs[0] };
}

/** 고른 글. 줄마다 한 줄씩이고, 고른 글자가 없는 줄은 빈 줄이 된다. */
export function blockText(text: string, segs: Seg[]): string {
  return segs.map(([f, t]) => text.slice(f, t)).join("\n");
}

/** 줄마다 고른 범위를 inserts의 같은 차례 글로 바꾼다(없으면 지운다). Ctrl+Z 한 번에 돌아가도록 Edit 하나로 만든다. */
export function replaceBlock(text: string, segs: Seg[], inserts: string[] = []): Edit {
  const from = segs[0][0];
  const to = segs[segs.length - 1][1];
  let out = "";
  let at = from;
  segs.forEach(([f, t], i) => {
    out += text.slice(at, f) + (inserts[i] ?? "");
    at = t;
  });
  // 지웠으면 네모가 있던 첫 줄에, 넣었으면 마지막으로 넣은 글 뒤에 커서를 둔다.
  const caret = inserts.length ? from + out.length : from;
  return { from, to, insert: out, select: [caret, caret], original: text.slice(from, to) };
}

/** 붙여 넣을 글을 줄마다 나눈다. 한 줄이면 모든 줄에 같은 글을, 줄 수가 같으면 한 줄씩. 줄 수가 다르면 null. */
export function pasteLines(clip: string, rows: number): string[] | null {
  const lines = clip.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
  if (lines.length === 1) return Array(rows).fill(lines[0]);
  if (lines.length === rows) return lines;
  // 끝의 빈 줄도 고른 줄일 수 있다(열 블록으로 복사한 글).
  const raw = clip.replace(/\r\n?/g, "\n").split("\n");
  return raw.length === rows ? raw : null;
}
