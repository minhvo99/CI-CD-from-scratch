import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonQuiz } from "@/components/LessonQuiz";
import { findLesson, lessons } from "@/lib/lessons";

export const dynamicParams = false;

export function generateStaticParams() {
  return lessons.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: PageProps<"/lessons/[slug]">): Promise<Metadata> {
  const found = findLesson((await params).slug);
  return found ? { title: found.lesson.title, description: found.lesson.summary } : {};
}

export default async function LessonPage({ params }: PageProps<"/lessons/[slug]">) {
  const found = findLesson((await params).slug);
  if (!found) notFound();
  const { lesson, index, prev, next } = found;

  return (
    <article className="lesson">
      <p className="eyebrow">
        Bài <span className="num">{index + 1}</span>/<span className="num">{lessons.length}</span> ·{" "}
        <span className="num">{lesson.minutes}</span> phút đọc
      </p>
      <h1>{lesson.title}</h1>
      <p className="lede">{lesson.summary}</p>

      <section className="goals" aria-label="Mục tiêu bài học">
        <p className="goals-title">Sau bài này bạn sẽ</p>
        <ul>
          {lesson.goals.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </section>

      <div className="prose">{lesson.body}</div>

      <LessonQuiz items={lesson.quiz} id={`quiz-${lesson.slug}`} />

      <nav className="pager" aria-label="Chuyển bài">
        {prev ? (
          <Link href={`/lessons/${prev.slug}/`} className="pager-prev">
            <span>← Bài trước</span>
            {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/lessons/${next.slug}/`} className="pager-next">
            <span>Bài tiếp →</span>
            {next.title}
          </Link>
        ) : (
          <Link href="/" className="pager-next">
            <span>Hoàn thành 🎉</span>
            Về trang chủ
          </Link>
        )}
      </nav>
    </article>
  );
}
