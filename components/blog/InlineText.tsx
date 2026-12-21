import Link from 'next/link';
import { Fragment } from 'react';

// Convierte "texto [enlace](/ruta) texto" en nodos de React.
// Admite enlaces internos (empiezan con "/") y externos (solo https://, abren en otra pestaña).
const LINK_RE = /\[([^\]]+)\]\((\/[^)]*|https:\/\/[^)\s]+)\)/g;

export default function InlineText({ text }: { text: string }) {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(LINK_RE.source, 'g');
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const [, label, href] = match;
    nodes.push(
      href.startsWith('/') ? (
        <Link key={match.index} href={href} className="text-[#254642] underline">
          {label}
        </Link>
      ) : (
        <a
          key={match.index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#254642] underline"
        >
          {label}
        </a>
      )
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return (
    <>
      {nodes.map((n, i) => (
        <Fragment key={i}>{n}</Fragment>
      ))}
    </>
  );
}
