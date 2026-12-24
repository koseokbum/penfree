import { describe, expect, it } from "vitest";
import { guessZoom } from "./zoom.ts";

describe("확대 배율 짐작", () => {
  it("창 테두리만큼 어긋나도 맞는 배율을 고른다", () => {
    expect(guessZoom(1300, 1284, 1)).toBe(1);
    expect(guessZoom(1300, 856, 1.5)).toBe(1.5);
    expect(guessZoom(1300, 1605, 0.8)).toBe(0.8);
  });
  it("Windows 화면 배율(125%, 150%)은 확대로 보지 않는다", () => {
    expect(guessZoom(1536, 1521, 1.25)).toBe(1);
    expect(guessZoom(1280, 1265, 1.5)).toBe(1);
    expect(guessZoom(1536, 1217, 1.5625)).toBe(1.25);
  });
  it("옆 패널로 화면이 좁아진 것을 확대로 보지 않는다", () => {
    expect(guessZoom(1900, 1500, 1)).toBe(1);
  });
  it("너비를 알 수 없으면 1", () => {
    expect(guessZoom(0, 0, 1)).toBe(1);
  });
});
