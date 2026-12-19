// 입력 창(textarea) 안의 커서가 보이는 자리에 있게 스크롤한다.
// 브라우저는 커서를 창 맨 아래 가장자리까지만 따라가므로, 아래로 쓰다 보면 커서가 가장자리에 붙거나
// (창이 화면보다 크면) 화면 밖으로 내려간다. 여기서는 커서 아래에 늘 몇 줄의 여유를 남긴다.

/** 커서 위치를 재려고 textarea와 같은 모양으로 글을 늘어놓는 숨은 div. */
let mirror: HTMLDivElement | null = null;

const COPY = [
  "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight",
  "textTransform", "wordSpacing", "tabSize", "paddingTop", "paddingLeft", "paddingRight",
  "borderTopWidth", "borderLeftWidth", "borderRightWidth",
] as const;

/** pos 자리 커서 줄의 위쪽 끝(textarea 내용 맨 위 기준, 위쪽 여백 포함)과 줄 높이(px). */
export function caretOffset(ta: HTMLTextAreaElement, pos: number): { top: number; height: number } {
  if (!mirror) {
    mirror = document.createElement("div");
    mirror.setAttribute("aria-hidden", "true");
    Object.assign(mirror.style, {
      position: "absolute", visibility: "hidden", top: "0", left: "-9999px",
      whiteSpace: "pre-wrap", overflowWrap: "break-word", wordBreak: "normal", boxSizing: "content-box",
      borderStyle: "solid", paddingBottom: "0", borderBottomWidth: "0", overflow: "hidden",
    });
    document.body.appendChild(mirror);
  }
  const cs = getComputedStyle(ta);
  for (const k of COPY) mirror.style[k] = cs[k];
  // 스크롤 막대를 뺀, 글이 실제로 놓이는 너비.
  mirror.style.width = `${ta.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)}px`;
  mirror.textContent = ta.value.slice(0, pos);
  const mark = document.createElement("span");
  mark.textContent = "\u200b"; // 폭 없는 글자: 커서가 놓일 줄을 잰다
  mirror.appendChild(mark);
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
  return { top: mark.offsetTop - parseFloat(cs.borderTopWidth), height: lh };
}

/**
 * 커서(selectionEnd)가 창 안에서, 그리고 화면 안에서 보이게 스크롤한다.
 * 아래쪽에는 lines줄만큼 여유를 남기고, 위쪽은 topGuard(px)만큼(한/영 표시 자리) 비켜 둔다.
 */
export function keepCaretVisible(ta: HTMLTextAreaElement, lines = 3, topGuard = 38): void {
  const { top, height } = caretOffset(ta, ta.selectionEnd);
  const margin = height * lines;

  // 1) 입력 창 안
  const viewTop = ta.scrollTop;
  const viewBottom = ta.scrollTop + ta.clientHeight;
  if (top + height + margin > viewBottom) {
    ta.scrollTop = top + height + margin - ta.clientHeight;
  } else if (top - topGuard < viewTop) {
    ta.scrollTop = Math.max(0, top - topGuard);
  }

  // 2) 화면(창이 화면보다 커서 페이지가 스크롤될 때)
  const r = ta.getBoundingClientRect();
  const caretBottom = r.top + (top - ta.scrollTop) + height;
  const room = window.innerHeight - caretBottom;
  if (room < margin) window.scrollBy({ top: margin - room });
}
