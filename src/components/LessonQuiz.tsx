"use client";

import { useState } from "react";
import type { QuizItem } from "@/lib/types";

export function LessonQuiz({ items, id }: { items: QuizItem[]; id: string }) {
  // picked[i] = chosen option index for question i
  const [picked, setPicked] = useState<Record<number, number>>({});
  const done = Object.keys(picked).length;
  const correct = items.filter((it, i) => picked[i] === it.answer).length;

  return (
    <section className="quiz" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Kiểm tra nhanh</h2>
      {items.map((it, i) => {
        const choice = picked[i];
        const answered = choice !== undefined;
        return (
          <fieldset key={it.q} className="quiz-q">
            <legend>
              {i + 1}. {it.q}
            </legend>
            {it.options.map((opt, j) => {
              const state = !answered ? "" : j === it.answer ? "is-right" : j === choice ? "is-wrong" : "";
              return (
                <label key={opt} className={`quiz-opt ${state}`}>
                  <input
                    type="radio"
                    name={`${id}-${i}`}
                    checked={choice === j}
                    disabled={answered}
                    onChange={() => setPicked((p) => ({ ...p, [i]: j }))}
                  />
                  <span>{opt}</span>
                </label>
              );
            })}
            <p className="quiz-explain" aria-live="polite">
              {answered ? (
                <>
                  <strong>{choice === it.answer ? "Chính xác." : "Chưa đúng."}</strong> {it.explain}
                </>
              ) : null}
            </p>
          </fieldset>
        );
      })}
      <div className="quiz-score">
        <span aria-live="polite">
          Đúng <span className="num">{correct}</span>/<span className="num">{items.length}</span>
        </span>
        {done > 0 ? (
          <button type="button" onClick={() => setPicked({})}>
            Làm lại
          </button>
        ) : null}
      </div>
    </section>
  );
}
