/**
 * EMR에서 복사한 영상·기능 검사 소견서(CT, MRI 등)를 "날짜 검사명"과 소견 목록으로 줄인다.
 *
 * 소견서는 "검사명  [검사일시:2026-01-02 09:10] 장소 (이름)" 줄로 시작하고 [FINDING], [CONCLUSION] 같은 제목으로 나뉜다.
 * 검사일시 뒤의 장소와 이름은 옮기지 않는다. 소견 글은 고치거나 판단하지 않고 그대로 옮기며, "-"만 있는 빈 항목만 뺀다.
 */

const HEADER = /^(.*?\S)\s*\[\s*검사일시\s*:\s*(\d{4}-\d{2}-\d{2})\b[^\]]*\]/;
const SECTION = /^\s*\[([A-Za-z][A-Za-z &/]*)\]\s*:?(.*)$/;

interface Report {
  title: string;
  sections: { name: string; lines: string[] }[];
}

/** 줄 앞의 "- ", "• " 표시를 뗀 글. "-"나 "."만 있으면 "". 번호(1.)는 그대로 둔다. */
function content(line: string): string {
  const s = line.trim().replace(/^[-•·*]\s+/, "");
  return /^[-–—.\s]*$/.test(s) ? "" : s;
}

function write(r: Report): string | null {
  const out: string[] = [];
  for (const { name, lines } of r.sections) {
    if (!lines.length) continue;
    // 소견은 제목 없이 쓰고, 결론·권고 등은 결과지의 제목을 붙여 구별한다.
    if (/^findings?$/i.test(name)) out.push(...lines.map((l) => `- ${l}`));
    else {
      const label = name[0].toUpperCase() + name.slice(1).toLowerCase();
      if (lines.length === 1) out.push(`${label}: ${lines[0]}`);
      else out.push(`${label}:`, ...lines.map((l) => `- ${l}`));
    }
  }
  return out.length ? [r.title, ...out].join("\n") : null;
}

/** 붙여 넣은 글이 소견서면 정리한 글을, 아니면 null을 돌려준다. 여러 개면 차례로 쓴다. */
export function summarizeReports(text: string): string | null {
  const reports: Report[] = [];
  for (const line of text.split("\n")) {
    const h = HEADER.exec(line);
    if (h) {
      reports.push({ title: `${h[2]} ${h[1].trim().replace(/\s+/g, " ")}`, sections: [{ name: "finding", lines: [] }] });
      continue;
    }
    const r = reports[reports.length - 1];
    if (!r) {
      // 소견서 앞에 다른 글이 있으면 빠뜨리지 않도록 원문을 그대로 붙인다.
      if (line.trim()) return null;
      continue;
    }
    const sec = SECTION.exec(line);
    if (sec) r.sections.push({ name: sec[1].trim(), lines: [] });
    const s = content(sec ? sec[2] : line);
    if (s) r.sections[r.sections.length - 1].lines.push(s);
  }
  const done = reports.map(write);
  // 소견이 하나도 없는 소견서가 있으면 정리하지 않는다("정상"으로 읽히지 않게).
  if (!done.length || done.includes(null)) return null;
  return done.join("\n\n") + (/\n\s*$/.test(text) ? "\n" : "");
}
