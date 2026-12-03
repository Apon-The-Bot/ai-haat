import React from "react";
import Link from "next/link";
import Image from "next/image";

function isSafeHref(href: string): boolean {
  return href.startsWith("/") || href.startsWith("https://") || href.startsWith("http://");
}

/**
 * Parses inline markdown syntax (**bold**, `code`, [label](href)) into safe React elements.
 */
export function renderSafeMarkdownInline(text: string): React.ReactNode[] {
  if (!text) return [];
  const tokenRegex = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={i} className="font-bold text-slate-900">
          {renderSafeMarkdownInline(part.slice(2, -2))}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code key={i} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.88em] text-[#1A1D26]">
          {part.slice(1, -1)}
        </code>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (isSafeHref(href)) {
        if (href.startsWith("/")) {
          return (
            <Link key={i} href={href} className="font-semibold text-[#FC5C03] underline underline-offset-2 hover:text-[#EC4001]">
              {label}
            </Link>
          );
        }
        return (
          <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#FC5C03] underline underline-offset-2 hover:text-[#EC4001]">
            {label}
          </a>
        );
      }
      return <React.Fragment key={i}>{label}</React.Fragment>;
    }

    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function parseTableBlock(block: string) {
  const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const parseCells = (row: string) =>
    row.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  const headers = parseCells(lines[0]);
  const isSeparator = /^\|?[\s:-]+\|/.test(lines[1]);
  const rows = (isSeparator ? lines.slice(2) : lines.slice(1)).map(parseCells);
  return { headers, rows };
}

export function BlogMarkdownContent({ content }: { content: string }) {
  const blocks = content.trim().split(/\n\n+/);

  return (
    <div className="prose prose-slate max-w-none space-y-6 pt-2 leading-relaxed text-slate-800">
      {blocks.map((block, index) => {
        const trimmed = block.trim();
        if (!trimmed || trimmed.startsWith("# ")) return null;

        if (trimmed === "---") {
          return <hr key={index} className="my-6 border-slate-200" />;
        }

        if (trimmed.startsWith("## ")) {
          return (
            <h2
              key={index}
              id={`section-${index}`}
              className="scroll-mt-24 border-b border-slate-100 pb-2 pt-4 text-xl font-black text-slate-900 sm:text-2xl"
            >
              {trimmed.slice(3)}
            </h2>
          );
        }

        if (trimmed.startsWith("### ")) {
          return (
            <h3 key={index} className="pt-2 text-lg font-bold text-slate-900">
              {trimmed.slice(4)}
            </h3>
          );
        }

        const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (imgMatch && imgMatch[2].startsWith("/")) {
          return (
            <figure key={index} className="my-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <Image src={imgMatch[2]} alt={imgMatch[1]} width={1280} height={720} className="h-auto w-full object-cover" />
            </figure>
          );
        }

        if (trimmed.startsWith("> ")) {
          const quoteLines = trimmed.split("\n").map((line) => line.replace(/^>\s?/, ""));
          return (
            <blockquote key={index} className="space-y-2 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 sm:p-5 text-sm sm:text-base text-slate-700">
              {quoteLines.map((line, idx) => (
                <div key={idx}>{renderSafeMarkdownInline(line)}</div>
              ))}
            </blockquote>
          );
        }

        if (trimmed.startsWith("|")) {
          const table = parseTableBlock(trimmed);
          if (table) {
            return (
              <div key={index} className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
                <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-slate-900">
                    <tr>
                      {table.headers.map((h, i) => (
                        <th key={i} className="border-b border-slate-200 px-4 py-3 font-bold">
                          {renderSafeMarkdownInline(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {table.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50/60">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-4 py-3 align-top">
                            {renderSafeMarkdownInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
        }

        if (/^[-*]\s/.test(trimmed)) {
          const items = trimmed.split("\n").map((l) => l.replace(/^[-*]\s+/, ""));
          return (
            <ul key={index} className="list-disc space-y-2 pl-5 text-sm sm:text-base text-slate-700">
              {items.map((li, idx) => (
                <li key={idx}>{renderSafeMarkdownInline(li)}</li>
              ))}
            </ul>
          );
        }

        if (/^[\d০-৯]+\.\s/.test(trimmed)) {
          const items = trimmed.split("\n").map((l) => l.replace(/^[\d০-৯]+\.\s+/, ""));
          return (
            <ol key={index} className="list-decimal space-y-2 pl-5 text-sm sm:text-base text-slate-700">
              {items.map((li, idx) => (
                <li key={idx}>{renderSafeMarkdownInline(li)}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={index} className="text-sm leading-relaxed text-slate-700 sm:text-base">
            {renderSafeMarkdownInline(trimmed)}
          </p>
        );
      })}
    </div>
  );
}
