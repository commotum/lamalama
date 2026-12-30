"use client";

import { LocalLink } from "../navigation";
import { homeFor, type Definition } from "./catalog";
import { families, reactName, shadcnUrl } from "./reference";

const names: Record<string, string> = { typography: "Typeset", textarea: "Text Area" };

export function TypeNotes({ definition }: { definition: Definition }) {
  const { type, family, appearance, behavior, content, guidance, comparison, shadcn } = definition;
  const related = families[family as keyof typeof families].filter(item => item !== type);
  return <section className="ds-type-notes" aria-label={type + " reference"}>
    <dl>
      <div><dt>Appearance</dt><dd>{appearance}</dd></div>
      <div><dt>Behavior</dt><dd>{behavior}</dd></div>
      <div><dt>Content</dt><dd>{content}</dd></div>
    </dl>
    <details>
      <summary>{family} · React, related types and shadcn/ui</summary>
      <p>React export <code>{reactName(type)}</code></p>
      <p>{guidance}</p>
      <p>{related.map(item => <LocalLink key={item} href={homeFor(item)}>{item}</LocalLink>)}</p>
      <p>{comparison}</p>
      {shadcn.length > 0 && <p>{shadcn.map(slug =>
        <a key={slug} href={shadcnUrl(slug)} target="_blank" rel="noreferrer">
          {names[slug] ?? slug.replaceAll("-", " ").replace(/\b\w/g, c => c.toUpperCase())} ↗
        </a>)}</p>}
    </details>
  </section>;
}
