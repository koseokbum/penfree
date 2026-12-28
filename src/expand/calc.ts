// 간단한 계산기. 식을 직접 읽어 계산한다(eval을 쓰지 않는다).
//   + - * / ^ ( ) 와 소수. 곱하기는 × x, 나누기는 ÷ 로 쳐도 된다. 한글 상태에서 친 x(ㅌ)도 곱하기로 본다.
//   1,200처럼 세 자리마다 찍은 쉼표는 무시한다.

export type CalcResult = { ok: true; value: number } | { ok: false; reason: "incomplete" | "zero" };

const INCOMPLETE: CalcResult = { ok: false, reason: "incomplete" };

export function calculate(src: string): CalcResult {
  const s = src.replace(/\d{1,3}(,\d{3})+(?![\d,])/g, (m) => m.replace(/,/g, "")).replace(/[×xXㅌ]/g, "*").replace(/÷/g, "/").replace(/[−–]/g, "-");
  const toks = s.match(/\d+\.?\d*|\.\d+|\S/g) ?? [];
  let i = 0;
  let zero = false;
  // 읽을 수 없는 식이면 NaN을 돌려준다(뒤 계산도 모두 NaN이 된다).
  const sum = (): number => {
    let v = product();
    while (toks[i] === "+" || toks[i] === "-") v = toks[i++] === "+" ? v + product() : v - product();
    return v;
  };
  const product = (): number => {
    let v = signed();
    while (toks[i] === "*" || toks[i] === "/") {
      if (toks[i++] === "*") v *= signed();
      else {
        const d = signed();
        if (d === 0) zero = true;
        v /= d;
      }
    }
    return v;
  };
  const signed = (): number => {
    if (toks[i] === "-") {
      i++;
      return -signed();
    }
    if (toks[i] === "+") {
      i++;
      return signed();
    }
    return power();
  };
  const power = (): number => {
    const v = atom();
    if (toks[i] !== "^") return v;
    i++;
    return v ** signed();
  };
  const atom = (): number => {
    const t = toks[i++];
    if (t === "(") {
      const v = sum();
      return toks[i++] === ")" ? v : NaN;
    }
    return t !== undefined && /^[\d.]*\d[\d.]*$/.test(t) ? Number(t) : NaN;
  };
  if (!toks.length) return INCOMPLETE;
  const value = sum();
  if (i !== toks.length) return INCOMPLETE;
  if (zero) return { ok: false, reason: "zero" };
  return Number.isFinite(value) ? { ok: true, value } : INCOMPLETE;
}

/** 답을 적는다. 소수는 여섯 자리까지(0.1+0.2가 0.30000000000000004로 보이지 않게), 아주 작은 수는 유효숫자 여섯 자리. */
export function formatNumber(v: number): string {
  const r = Math.abs(v) >= 0.001 ? Math.round(v * 1e6) / 1e6 : Number(v.toPrecision(6));
  return String(Number.isFinite(r) ? r || 0 : v);
}
