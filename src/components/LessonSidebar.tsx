"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export type NavPart = { title: string; lessons: { slug: string; title: string }[] };

export function LessonSidebar({ parts }: { parts: NavPart[] }) {
  const pathname = usePathname();
  // Remember which page the menu was opened on: navigating elsewhere closes it, no effect needed.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;

  return (
    <div className="sidebar" data-open={open}>
      <button
        type="button"
        className="sidebar-toggle"
        aria-expanded={open}
        aria-controls="lesson-nav"
        onClick={() => setOpenOn(open ? null : pathname)}
      >
        {open ? "Đóng mục lục" : "Mục lục bài học"}
      </button>
      <nav id="lesson-nav" aria-label="Bài học">
        <Link href="/" className={pathname === "/" ? "is-active" : undefined} aria-current={pathname === "/" ? "page" : undefined}>
          Trang chủ &amp; lộ trình
        </Link>
        {parts.map((part) => (
          <div key={part.title} className="nav-part">
            <p className="nav-part-title">{part.title}</p>
            <ul>
              {part.lessons.map((l) => {
                const active = pathname === `/lessons/${l.slug}/` || pathname === `/lessons/${l.slug}`;
                return (
                  <li key={l.slug}>
                    <Link
                      href={`/lessons/${l.slug}/`}
                      className={active ? "is-active" : undefined}
                      aria-current={active ? "page" : undefined}
                    >
                      {l.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}
