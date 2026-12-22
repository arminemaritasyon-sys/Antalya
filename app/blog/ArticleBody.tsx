import Link from "next/link";

function inlineContent(line: string, keyPrefix: string, allowedInternalPaths: Set<string>) {
  const tokenPattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|\[[^\]]+\]\(\/[^)]*\))/g;
  return line.split(tokenPattern).filter(Boolean).map((part, index) => {
    const key = keyPrefix + index;
    const link = part.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/);
    if (link && allowedInternalPaths.has(link[2])) return <Link key={key} href={link[2]}>{link[1]}</Link>;
    if (link) return <span key={key}>{link[1]}</span>;
    if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export function articleContent(content: string, allowedInternalPaths: Set<string>) {
  // The article starts with H1; normalize an initial H3 to H2 for screen readers.
  let hasSectionHeading = false;
  return content.split(/\r?\n/).map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return null;
    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      return <hr key={index} style={{ border: 0, borderTop: "1px solid #e5e0dc", margin: "28px 0" }} />;
    }

    // The page title already supplies the article's single H1. Any H1 inside
    // generated body content is therefore rendered as an H2 section heading.
    const explicitHeading = trimmed.match(/^H([1-3])\s*:\s*(.+)$/i);
    const markdownHeading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    const headingLevel = explicitHeading
      ? (explicitHeading[1] === "3" ? 3 : 2)
      : markdownHeading
        ? (markdownHeading[1].length === 3 ? 3 : 2)
        : 0;
    const headingText = explicitHeading?.[2] || markdownHeading?.[2];
    if ((headingLevel === 2 || (headingLevel === 3 && !hasSectionHeading)) && headingText) {
      hasSectionHeading = true;
      return <h2 key={index} style={{ fontSize: 26, lineHeight: 1.3, margin: "34px 0 14px" }}>{inlineContent(headingText, "h" + index, allowedInternalPaths)}</h2>;
    }
    if (headingLevel === 3 && headingText) {
      return <h3 key={index} style={{ fontSize: 21, lineHeight: 1.35, margin: "26px 0 12px" }}>{inlineContent(headingText, "h" + index, allowedInternalPaths)}</h3>;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      return <ul key={index} style={{ paddingLeft: 24, margin: "0 0 16px" }}><li style={{ fontSize: 17, lineHeight: 1.8 }}>{inlineContent(trimmed.replace(/^[-*]\s+/, ""), "l" + index, allowedInternalPaths)}</li></ul>;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      return <ol key={index} style={{ paddingLeft: 24, margin: "0 0 16px" }}><li style={{ fontSize: 17, lineHeight: 1.8 }}>{inlineContent(trimmed.replace(/^\d+\.\s+/, ""), "o" + index, allowedInternalPaths)}</li></ol>;
    }
    return <p key={index} style={{ fontSize: 17, lineHeight: 1.9, whiteSpace: "pre-wrap", margin: "0 0 20px" }}>{inlineContent(trimmed, "p" + index, allowedInternalPaths)}</p>;
  });
}
