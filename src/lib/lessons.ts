import { part1 } from "@/content/part1";
import { part2 } from "@/content/part2";
import { part3 } from "@/content/part3";
import { part4 } from "@/content/part4";
import { part5 } from "@/content/part5";
import type { Part } from "@/lib/types";

export const parts: Part[] = [part1, part2, part3, part4, part5];
export const lessons = parts.flatMap((p) => p.lessons);

const bySlug = new Map(lessons.map((l, i) => [l.slug, i]));

export function findLesson(slug: string) {
  const i = bySlug.get(slug);
  if (i === undefined) return null;
  return { lesson: lessons[i], index: i, prev: lessons[i - 1], next: lessons[i + 1] };
}

/** Only what the client-side nav needs — keeps the RSC payload small. */
export const navParts = parts.map((p) => ({
  title: p.title,
  lessons: p.lessons.map(({ slug, title }) => ({ slug, title })),
}));
