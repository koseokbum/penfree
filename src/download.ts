/** 글을 파일로 내려받는다. */
export function downloadText(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  // 바로 없애면 내려받기가 시작되기 전에 주소가 사라지는 환경이 있어 넉넉히 기다린다.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
