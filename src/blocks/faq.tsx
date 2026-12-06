import { useId, useState } from 'react';

import { m } from '@/paraglide/messages.js';
import { splitLastWord } from '@/components/ink';

import '@/styles/ink-sections.css';

/** Question positions along the curve (percent of the field) and their tilt. */
const NODES = [
  [14, 30, -5],
  [36, 72, 3],
  [57, 24, -3],
  [76, 70, 4],
  [86, 18, 2],
] as const;

export function FAQ() {
  const [open, setOpen] = useState(0);
  const answerId = useId();
  const items = [
    {
      question: m['svgai.marketing.faq_input_question'](),
      answer: m['svgai.marketing.faq_input_answer'](),
    },
    {
      question: m['svgai.marketing.faq_paths_question'](),
      answer: m['svgai.marketing.faq_paths_answer'](),
    },
    {
      question: m['svgai.marketing.faq_formats_question'](),
      answer: m['svgai.marketing.faq_formats_answer'](),
    },
    {
      question: m['svgai.marketing.faq_privacy_question'](),
      answer: m['svgai.marketing.faq_privacy_answer'](),
    },
    {
      question: m['svgai.marketing.faq_tools_question'](),
      answer: m['svgai.marketing.faq_tools_answer'](),
    },
  ];
  const [titleStart, titleEnd] = splitLastWord(
    m['svgai.marketing.faq_title'](),
    2
  );

  return (
    <section id="faq" className="ink vm-faq">
      <div className="ink-inner vm-faq-inner">
        <div className="vm-faq-header">
          <h2 className="ink-title">
            {titleStart}
            <span className="ink-outline">{titleEnd}</span>
          </h2>
          <p className="ink-mono">{m['svgai.marketing.faq_description']()}</p>
        </div>

        <div className="vm-faq-field">
          <svg
            className="vm-faq-curve"
            aria-hidden="true"
            viewBox="0 0 1280 420"
            preserveAspectRatio="none"
          >
            <path
              d="M-40 330 C 60 120, 180 90, 260 150 S 420 300, 520 300 S 700 70, 800 110 S 980 330, 1060 280 S 1220 40, 1320 70"
              className="vm-faq-path"
            />
            <path
              d="M200 70 L320 230 M440 330 L600 270 M720 50 L880 170 M990 330 L1130 230"
              className="vm-faq-handles"
            />
            {[
              [200, 70],
              [600, 270],
              [880, 170],
              [1130, 230],
            ].map(([cx, cy]) => (
              <circle key={cx} cx={cx} cy={cy} r="5" className="vm-faq-point" />
            ))}
          </svg>
          {items.map((item, index) => {
            const [x, y, tilt] = NODES[index % NODES.length];
            return (
              <button
                key={item.question}
                type="button"
                className="vm-faq-node"
                aria-expanded={open === index}
                aria-controls={`${answerId}-${index}`}
                onClick={() => setOpen(index)}
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  ['--tilt' as string]: `${tilt}deg`,
                }}
              >
                <span aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>{item.question}</span>
              </button>
            );
          })}
        </div>

        <div className="vm-faq-answers" aria-live="polite">
          {items.map((item, index) => (
            <div
              key={item.question}
              id={`${answerId}-${index}`}
              className="vm-faq-answer"
              data-open={open === index}
            >
              <span className="ink-outline" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div>
                <h3>{item.question}</h3>
                <p>{item.answer}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
