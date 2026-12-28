// 날짜 도우미. 확장 엔진(engine.ts)과 노트패드 화면이 쓴다.

const pad = (n: number) => String(n).padStart(2, "0");

/** 오늘 날짜 YYYY-MM-DD (이 컴퓨터의 시간대). */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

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

const DAY = 86_400_000;
/** YYYY-MM-DD를 1970-01-01부터 센 날수로(UTC로 세어 시간대·서머타임에 흔들리지 않는다). 없는 날짜면 null. */
function dayNumber(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const t = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== date ? null : t / DAY;
}

/** date에서 n일 뒤(음수면 앞)의 날짜. 계산할 수 없거나 네 자리 연도를 벗어나면 null. */
export function addDays(date: string, n: number): string | null {
  const d = dayNumber(date);
  if (d === null || !Number.isInteger(n)) return null;
  const r = new Date((d + n) * DAY);
  if (Number.isNaN(r.getTime())) return null;
  const s = r.toISOString();
  return /^\d{4}-/.test(s) ? s.slice(0, 10) : null;
}

/** from에서 to까지의 날수(to가 앞이면 음수). 없는 날짜면 null. */
export function daysBetween(from: string, to: string): number | null {
  const [a, b] = [dayNumber(from), dayNumber(to)];
  return a === null || b === null ? null : b - a;
}
