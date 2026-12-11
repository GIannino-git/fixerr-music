/**
 * Minimal, XSS-safe rich text: paragraphs, "## " headings and "- " lists.
 * Content is rendered as React text nodes (never as raw HTML).
 */
export function RichText({ text, className = "prose-fx" }: { text: string; className?: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={className}>
      {blocks.map((b, i) => {
        if (b.startsWith("## ")) return <h2 key={i}>{b.slice(3)}</h2>;
        if (b.split("\n").every((l) => l.startsWith("- "))) return <ul key={i}>{b.split("\n").map((l, j) => <li key={j}>{l.slice(2)}</li>)}</ul>;
        return <p key={i}>{b}</p>;
      })}
    </div>
  );
}
