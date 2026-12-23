import Link from "next/link";

/** Turns [words](/page) into a link. Only pages of this site and https addresses count; anything else stays as written. */
function linked(text: string) {
  return text.split(/(\[[^\]\n]+\]\((?:\/(?!\/)|https:\/\/)[^\s)]*\))/).map((part, i) => {
    const link = i % 2 ? /^\[(.+)\]\((.+)\)$/.exec(part) : null;
    if (!link) return part;
    return link[2].startsWith("/") ? (
      <Link key={i} href={link[2]}>
        {link[1]}
      </Link>
    ) : (
      <a key={i} href={link[2]}>
        {link[1]}
      </a>
    );
  });
}

/** Plain text with links, "## " headings, "- " lists and an empty line between paragraphs. */
export function PostBody({ text }: { text: string }) {
  const blocks = text
    .replace(/\r/g, "")
    .replace(/^(## .*)$/gm, "\n$1\n")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  return blocks.map((block, i) => {
    if (block.startsWith("## ")) return <h2 key={i}>{block.slice(3)}</h2>;
    const lines = block.split("\n");
    if (lines.every((l) => l.startsWith("- ")))
      return (
        <ul key={i} className="dots">
          {lines.map((l, j) => (
            <li key={j}><span>{linked(l.slice(2))}</span></li>
          ))}
        </ul>
      );
    return <p key={i}>{linked(block)}</p>;
  });
}
