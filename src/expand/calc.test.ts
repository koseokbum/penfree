import { describe, expect, it } from "vitest";
import { calculate, formatNumber } from "./calc.ts";

const calc = (s: string) => {
  const r = calculate(s);
  return r.ok ? formatNumber(r.value) : r.reason;
};

describe("간단한 계산기", () => {
  it("사칙연산과 순서, 괄호", () => {
    expect(calc("1+2*3")).toBe("7");
    expect(calc("(1+2)*3")).toBe("9");
    expect(calc("10-3-2")).toBe("5");
    expect(calc("100/5/2")).toBe("10");
    expect(calc("70 / 1.75^2")).toBe("22.857143");
  });
  it("음수와 거듭제곱", () => {
    expect(calc("-5+3")).toBe("-2");
    expect(calc("2*-3")).toBe("-6");
    expect(calc("-2^2")).toBe("-4");
    expect(calc("2^3^2")).toBe("512");
    expect(calc("2^-1")).toBe("0.5");
  });
  it("다른 모양의 기호와 쉼표", () => {
    expect(calc("5 x 3")).toBe("15");
    expect(calc("5ㅌ3")).toBe("15");
    expect(calc("6÷4×2")).toBe("3");
    expect(calc("1,200*2")).toBe("2400");
    expect(calc("1,234,567+1")).toBe("1234568");
    expect(calc(".5+1.")).toBe("1.5");
  });
  it("소수 찌꺼기를 보이지 않고, 작은 수를 0으로 만들지 않는다", () => {
    expect(calc("0.1+0.2")).toBe("0.3");
    expect(calc("1/3")).toBe("0.333333");
    expect(calc("1/30000")).toBe("0.0000333333");
    expect(calc("0*-1")).toBe("0");
  });
  it("덜 친 식이나 읽을 수 없는 식은 계산하지 않는다", () => {
    for (const s of ["", "1+", "(1+2", "1+2)", "1 2", "1,5", "1.2.3", "abc", "2(3)", "10%", "*3"]) expect(calc(s)).toBe("incomplete");
  });
  it("0으로 나누기", () => {
    expect(calc("5/0")).toBe("zero");
    expect(calc("5/(2-2)")).toBe("zero");
  });
});
