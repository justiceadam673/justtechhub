/** Plain text with "## " headings, "- " lists and an empty line between paragraphs. */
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
            <li key={j}>{l.slice(2)}</li>
          ))}
        </ul>
      );
    return <p key={i}>{block}</p>;
  });
}
