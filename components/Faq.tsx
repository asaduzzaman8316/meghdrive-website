"use client";

import { useState } from "react";

export type FaqItem = { question: string; answer: string };

/** Smooth accordion FAQ (height animates via grid-template-rows trick). */
export default function Faq({ items }: { items: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="faq-list">
      {items.map((item, i) => {
        const open = openIndex === i;
        return (
          <div key={item.question} className={`faq-item ${open ? "faq-open" : ""}`}>
            <button
              className="faq-question"
              aria-expanded={open}
              onClick={() => setOpenIndex(open ? null : i)}
            >
              <span>{item.question}</span>
              <span className="faq-chevron" aria-hidden="true" />
            </button>
            <div className="faq-answer-wrap">
              <div className="faq-answer">
                <p>{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
