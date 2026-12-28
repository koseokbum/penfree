import { useState } from "react";
import { calculate, formatNumber } from "../expand/calc.ts";
import { copyText } from "./copy.ts";

/** 간단한 계산기. 식을 치는 동안 아래에 답이 뜬다. Enter는 식을 답으로 바꾸고, 답을 누르면 복사한다. */
export function Calc() {
  const [expr, setExpr] = useState("");
  const [focused, setFocused] = useState(false);
  const [copied, setCopied] = useState(false);
  const r = calculate(expr);
  const answer = r.ok ? formatNumber(r.value) : null;
  const change = (v: string) => {
    setExpr(v);
    setCopied(false);
  };
  return (
    <span className="calc">
      <input
        type="text"
        aria-label="계산기"
        placeholder="계산 12*3"
        title="식을 치면 답이 뜬다. + - * / ^ ( )를 쓴다. Enter는 식을 답으로 바꾸고, Esc는 지운다."
        autoComplete="off"
        spellCheck={false}
        value={expr}
        onChange={(e) => change(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter" && answer !== null) change(answer);
          else if (e.key === "Escape") change("");
        }}
      />
      {focused && expr.trim() && (
        <span className="calc-out" role="status">
          {answer !== null ? (
            <button
              type="button"
              title="답을 클립보드에 복사한다."
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void copyText(answer).then(() => setCopied(true))}
            >
              = <b>{answer}</b> <small>{copied ? "복사됨" : "복사"}</small>
            </button>
          ) : (
            <span className="dim">{!r.ok && r.reason === "zero" ? "0으로 나눌 수 없습니다" : "= …"}</span>
          )}
        </span>
      )}
    </span>
  );
}
