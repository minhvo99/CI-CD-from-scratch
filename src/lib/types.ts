import type { ReactNode } from "react";

export type QuizItem = {
  q: string;
  options: string[];
  /** index into options */
  answer: number;
  explain: string;
};

export type Lesson = {
  slug: string;
  title: string;
  summary: string;
  /** minutes */
  minutes: number;
  goals: string[];
  body: ReactNode;
  quiz: QuizItem[];
};

export type Part = {
  title: string;
  lessons: Lesson[];
};
