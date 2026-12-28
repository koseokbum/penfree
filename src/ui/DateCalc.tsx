import { useEffect, useState } from "react";
import { addDays, daysBetween, today } from "../expand/dates.ts";

/** "42" → 42. 비었거나 정수가 아니면 null. */
const toDays = (s: string): number | null => (/^-?\d+$/.test(s) ? Number(s) : null);

/**
 * 날짜 계산: [기준 날짜] [N]일 후 [날짜]. N을 고치면 뒤 날짜를, 뒤 날짜를 고치면 N을 계산한다.
 * 기준 날짜를 고치면 N은 두고 뒤 날짜를 다시 계산한다.
 */
export function DateCalc() {
  const [now, setNow] = useState(today);
  // null이면 오늘을 따라간다(앱을 켜 둔 채 자정을 넘겨도).
  const [picked, setPicked] = useState<string | null>(null);
  const [days, setDays] = useState("");
  const [target, setTarget] = useState("");
  const base = picked ?? now;

  useEffect(() => {
    const sync = () => setNow(today());
    const id = window.setInterval(sync, 20_000);
    window.addEventListener("focus", sync);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", sync);
    };
  }, []);

  const targetOf = (from: string, d: string) => {
    const n = toDays(d);
    return n === null ? "" : (addDays(from, n) ?? "");
  };
  // 기준 날짜가 바뀌면(직접 고치거나 자정을 넘기면) 뒤 날짜를 다시 계산한다. 날짜를 치는 도중(빈 값)에는 그대로 둔다.
  useEffect(() => {
    if (base) setTarget(targetOf(base, days));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);

  return (
    <span className="datecalc" role="group" aria-label="날짜 계산">
      <input type="date" max="9999-12-31" aria-label="기준 날짜" title="기준 날짜. 처음에는 오늘이다." value={base} onChange={(e) => setPicked(e.target.value)} />
      {picked !== null && picked !== now && (
        <button type="button" title="기준 날짜를 오늘로 되돌린다." onClick={() => setPicked(null)}>
          오늘로
        </button>
      )}
      <label title="날수를 치면 오른쪽 날짜가 계산된다. 앞 날짜는 -7처럼 친다.">
        <input
          type="number"
          step={1}
          aria-label="며칠 후"
          placeholder="N"
          value={days}
          onChange={(e) => {
            setDays(e.target.value);
            setTarget(targetOf(base, e.target.value));
          }}
        />
        일 후
      </label>
      <input
        type="date"
        max="9999-12-31"
        aria-label="N일 후 날짜"
        title="날짜를 넣으면 왼쪽의 날수가 계산된다."
        value={target}
        onChange={(e) => {
          setTarget(e.target.value);
          setDays(String(daysBetween(base, e.target.value) ?? ""));
        }}
      />
    </span>
  );
}
