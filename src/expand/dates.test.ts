import { describe, expect, it } from "vitest";
import { addDays, daysBetween } from "./dates.ts";

describe("날짜 계산", () => {
  it("N일 후의 날짜와 두 날짜 사이의 날수가 서로 맞는다", () => {
    for (const [n, d] of [[7, "2027-01-04"], [42, "2027-02-08"], [63, "2027-03-01"], [182, "2027-06-28"], [0, "2026-12-28"], [-28, "2026-11-30"]] as const) {
      expect(addDays("2026-12-28", n)).toBe(d);
      expect(daysBetween("2026-12-28", d)).toBe(n);
    }
  });
  it("윤년", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
  });
  it("계산할 수 없으면 null", () => {
    expect(addDays("", 7)).toBeNull();
    expect(addDays("2027-02-30", 7)).toBeNull();
    expect(addDays("2026-12-28", 1.5)).toBeNull();
    expect(addDays("2026-12-28", 9_999_999)).toBeNull();
    expect(addDays("2026-12-28", 1e15)).toBeNull();
    expect(daysBetween("2026-12-28", "")).toBeNull();
  });
});
