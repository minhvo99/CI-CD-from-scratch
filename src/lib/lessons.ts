import { foundations } from "@/content/foundations";
import { devsecops } from "@/content/devsecops";
import { releaseAndDeploy } from "@/content/release-and-deploy";
import { kubernetesGitops } from "@/content/kubernetes-gitops";
import { wrapUp } from "@/content/wrap-up";
import type { Part } from "@/lib/types";

export const parts: Part[] = [foundations, devsecops, releaseAndDeploy, kubernetesGitops, wrapUp];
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
