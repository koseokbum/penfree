// 날짜 줄여 쓰기. 칸을 떠날 때(화면)와 출력할 때(render) 같은 규칙으로 바꾼다.
//   250515 / 20250515  -> 2025-05-15   (글 사이에 섞여 있어도 된다: "250323 left ..." )
//   0515               -> 올해-05-15   (칸에 이것만 있을 때)
//   . 또는 t           -> 오늘 날짜     (칸에 이것만 있을 때)
// 날짜로 읽을 수 없는 숫자(13월, 32일, 1000 mg 등)는 그대로 둔다.
import { today } from "./types.ts";

const pad = (n: number) => String(n).padStart(2, "0");

/** 실제로 있는 날짜면 YYYY-MM-DD, 아니면 null. */
function ymd(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1) return null;
  const last = new Date(y, m, 0).getDate();
  return d > last ? null : `${y}-${pad(m)}-${pad(d)}`;
}

/** 6자리(YYMMDD)·8자리(YYYYMMDD) 숫자 하나를 날짜로. 두 자리 연도가 올해보다 뒤면 1900년대로 본다. */
export function digitsToDate(s: string, now: string): string | null {
  const thisYear = Number(now.slice(0, 4));
  if (s.length === 8) return ymd(Number(s.slice(0, 4)), Number(s.slice(4, 6)), Number(s.slice(6, 8)));
  let y = 2000 + Number(s.slice(0, 2));
  if (y > thisYear) y -= 100;
  return ymd(y, Number(s.slice(2, 4)), Number(s.slice(4, 6)));
}

/** 칸의 값에서 줄여 쓴 날짜를 YYYY-MM-DD로 바꾼다. now는 시험용(기본값 오늘). */
export function expandDates(value: string, now: string = today()): string {
  const t = value.trim();
  if (t === "." || t.toLowerCase() === "t") return now;
  if (/^\d{4}$/.test(t)) return ymd(Number(now.slice(0, 4)), Number(t.slice(0, 2)), Number(t.slice(2, 4))) ?? value;
  // 숫자·점·하이픈·슬래시에 붙어 있지 않은 6자리·8자리 숫자만 본다 (전화번호, 소수, 이미 쓴 날짜를 건드리지 않게).
  return value.replace(/(?<![\d.\-/])(\d{8}|\d{6})(?![\d.\-/])/g, (m) => digitsToDate(m, now) ?? m);
}
