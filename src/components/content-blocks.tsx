import type { ReactNode } from "react";

/** Code block. `title` is usually the file name. */
export function CodeBlock({ children, title }: { children: string; title?: string }) {
  return (
    <figure className="code">
      {title ? <figcaption translate="no">{title}</figcaption> : null}
      <pre tabIndex={0}>
        <code translate="no">{children.trim()}</code>
      </pre>
    </figure>
  );
}

export function TipCallout({ children, title = "Ghi nhớ" }: { children: ReactNode; title?: string }) {
  return (
    <aside className="callout callout-tip">
      <strong>{title}</strong>
      <div>{children}</div>
    </aside>
  );
}

export function PitfallCallout({ children, title = "Cạm bẫy" }: { children: ReactNode; title?: string }) {
  return (
    <aside className="callout callout-warn">
      <strong>{title}</strong>
      <div>{children}</div>
    </aside>
  );
}

/** Horizontal pipeline diagram: a row of stages joined by arrows. Wraps on narrow screens. */
export function PipelineFlow({ steps, label }: { steps: { name: string; note?: string }[]; label: string }) {
  return (
    <ol className="flow" aria-label={label}>
      {steps.map((s) => (
        <li key={s.name}>
          <span className="flow-name">{s.name}</span>
          {s.note ? <span className="flow-note">{s.note}</span> : null}
        </li>
      ))}
    </ol>
  );
}

export function DataTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="table-wrap" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Section heading with a stable anchor. */
export function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id}>
      <a href={`#${id}`} className="anchor">
        {children}
      </a>
    </h2>
  );
}
