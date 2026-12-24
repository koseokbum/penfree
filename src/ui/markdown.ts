// 화면에 그려진 사용법(Help.tsx)을 Markdown으로 바꾼다. 문서를 따로 두지 않아 화면과 늘 같다.
// 사용법이 쓰는 태그만 다룬다: h1~h3, p, ul·li(겹침 포함), table, b, code, kbd, br. data-md="skip"은 뺀다.

/** DOM Node 중 여기서 쓰는 부분. */
export interface MdNode {
  nodeName: string;
  textContent: string | null;
  childNodes: ArrayLike<MdNode>;
  getAttribute?: (name: string) => string | null;
}

const kids = (n: MdNode): MdNode[] => Array.from(n.childNodes);
const tag = (n: MdNode): string => n.nodeName.toLowerCase();
const WORD = /[\p{L}\p{N}]/u;

/** 문장 안의 글. kbd와 code는 `글`, b는 **글**로 쓴다. */
function inline(nodes: MdNode[]): string {
  const parts = nodes.map((n) => {
    const t = tag(n);
    if (t === "#text") return (n.textContent ?? "").replace(/\s+/g, " ").replace(/[\\`*_~<[\]|]/g, "\\$&");
    if (t === "code" || t === "kbd") return "`" + (n.textContent ?? "").replaceAll("|", "\\|") + "`";
    if (t === "#comment") return "";
    if (t === "br") return "<br>";
    return inline(kids(n));
  });
  return parts
    .map((s, i) => {
      if (tag(nodes[i]) !== "b") return s;
      // Markdown은 **"글"**처럼 기호로 끝난 굵은 글에 조사가 바로 붙으면 굵게 보지 않는다. 그때만 <b>를 쓴다.
      const before = parts.slice(0, i).join("").at(-1) ?? "";
      const after = parts.slice(i + 1).join("")[0] ?? "";
      const broken = (WORD.test(after) && !WORD.test(s.at(-1) ?? "")) || (WORD.test(before) && !WORD.test(s[0] ?? ""));
      return broken ? `<b>${s}</b>` : `**${s}**`;
    })
    .join("");
}

function list(ul: MdNode, indent: string): string {
  return kids(ul)
    .filter((n) => tag(n) === "li")
    .map((li) => {
      const own = inline(kids(li).filter((n) => tag(n) !== "ul")).trim();
      const nested = kids(li).filter((n) => tag(n) === "ul").map((u) => "\n" + list(u, indent + "  "));
      return `${indent}- ${own}${nested.join("")}`;
    })
    .join("\n");
}

function table(t: MdNode): string {
  const rows = kids(t).flatMap(kids).filter((n) => tag(n) === "tr");
  const lines = rows.map((r) => `| ${kids(r).map((c) => inline(kids(c)).trim()).join(" | ")} |`);
  const cols = rows[0] ? kids(rows[0]).length : 0;
  lines.splice(1, 0, `|${" --- |".repeat(cols)}`);
  return lines.join("\n");
}

function blocks(n: MdNode): string[] {
  if (n.getAttribute?.("data-md") === "skip") return [];
  switch (tag(n)) {
    case "h1": return ["# " + inline(kids(n)).trim()];
    case "h2": return ["## " + inline(kids(n)).trim()];
    case "h3": return ["### " + inline(kids(n)).trim()];
    case "p": return [inline(kids(n)).trim()];
    case "ul": return [list(n, "")];
    case "table": return [table(n)];
    default: return kids(n).flatMap(blocks);
  }
}

export function toMarkdown(root: MdNode): string {
  return blocks(root).filter(Boolean).join("\n\n") + "\n";
}
