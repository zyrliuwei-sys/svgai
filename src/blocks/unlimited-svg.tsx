import {
  ArrowRight,
  ArrowUpRight,
  Cpu,
  Layers,
  PenTool,
  Plus,
  ScanLine,
  Type,
} from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { brandName } from '@/config/brand';
import { UNLIMITED_SVG_CREDITS } from '@/config/generation';
import { m } from '@/paraglide/messages.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { Breadcrumb } from '@/blocks/svg-inner-pages';
import { SvgClosing } from '@/blocks/svg-story';
import { UnlimitedSvgStudio } from '@/blocks/unlimited-svg-studio';
import { splitLastWord } from '@/components/ink';

import '@/styles/ink.css';
import '@/styles/vector-page.css';
import '@/styles/unlimited-svg.css';

const GITHUB_URL = 'https://github.com/baidu/Unlimited-SVG';
const HUGGING_FACE_URL = 'https://huggingface.co/baidu/Unlimited-SVG';

/** FAQ entries, shared by the page and its FAQPage structured data. */
export function unlimitedFaq() {
  return [
    [m['svgai.unlimited.faq_1_q'](), m['svgai.unlimited.faq_1_a']()],
    [
      m['svgai.unlimited.faq_2_q'](),
      m['svgai.unlimited.faq_2_a']({
        brand: brandName,
        credits: UNLIMITED_SVG_CREDITS,
      }),
    ],
    [m['svgai.unlimited.faq_3_q'](), m['svgai.unlimited.faq_3_a']()],
    [m['svgai.unlimited.faq_4_q'](), m['svgai.unlimited.faq_4_a']()],
    [m['svgai.unlimited.faq_5_q'](), m['svgai.unlimited.faq_5_a']()],
    [
      m['svgai.unlimited.faq_6_q']({ brand: brandName }),
      m['svgai.unlimited.faq_6_a']({ brand: brandName }),
    ],
    [
      m['svgai.unlimited.faq_7_q'](),
      m['svgai.unlimited.faq_7_a']({ brand: brandName }),
    ],
  ].map(([question, answer]) => ({ question, answer }));
}

function SectionTitle({ tag, title }: { tag: string; title: string }) {
  const [start, end] = splitLastWord(title);
  return (
    <>
      <span className="ink-tag">{tag}</span>
      <h2 className="ink-title vx-title">
        {start} <span className="ink-outline">{end}</span>
      </h2>
    </>
  );
}

export function UnlimitedSvgPage() {
  const facts = [
    [
      m['svgai.unlimited.fact_active_value'](),
      m['svgai.unlimited.fact_active'](),
    ],
    [
      m['svgai.unlimited.fact_input_value'](),
      m['svgai.unlimited.fact_input'](),
    ],
    [
      m['svgai.unlimited.fact_tokens_value'](),
      m['svgai.unlimited.fact_tokens'](),
    ],
    [
      m['svgai.unlimited.fact_license_value'](),
      m['svgai.unlimited.fact_license'](),
    ],
  ];
  const differences = [
    {
      icon: Layers,
      title: m['svgai.unlimited.diff_groups_title'](),
      text: m['svgai.unlimited.diff_groups_text'](),
    },
    {
      icon: Type,
      title: m['svgai.unlimited.diff_text_title'](),
      text: m['svgai.unlimited.diff_text_text'](),
    },
    {
      icon: PenTool,
      title: m['svgai.unlimited.diff_shapes_title'](),
      text: m['svgai.unlimited.diff_shapes_text'](),
    },
    {
      icon: Cpu,
      title: m['svgai.unlimited.diff_gpu_title'](),
      text: m['svgai.unlimited.diff_gpu_text'](),
    },
  ];
  const steps = [
    {
      n: 1,
      title: m['svgai.unlimited.step_1_title'](),
      text: m['svgai.unlimited.step_1_text'](),
    },
    {
      n: 2,
      title: m['svgai.unlimited.step_2_title'](),
      text: m['svgai.unlimited.step_2_text'](),
    },
    {
      n: 3,
      title: m['svgai.unlimited.step_3_title'](),
      text: m['svgai.unlimited.step_3_text'](),
    },
  ];
  const [headStart, headEnd] = splitLastWord(m['svgai.unlimited.heading']());

  return (
    <div className="svgai-page svg-inner-page">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Breadcrumb label={m['svgai.marketing.nav_unlimited']()} />

        <section className="ink us-hero" aria-labelledby="unlimited-heading">
          <div className="ink-inner us-hero-inner">
            <div className="us-hero-copy">
              <span className="ink-tag">{m['svgai.unlimited.tag']()}</span>
              <h1 id="unlimited-heading" className="ink-title us-hero-title">
                {headStart} <span className="ink-outline">{headEnd}</span>
              </h1>
              <p className="us-hero-lead">{m['svgai.unlimited.subtitle']()}</p>
              <ul className="us-hero-points">
                <li>
                  <ScanLine size={16} aria-hidden="true" />
                  {m['svgai.unlimited.point_redraw']()}
                </li>
                <li>
                  <Layers size={16} aria-hidden="true" />
                  {m['svgai.unlimited.point_layers']()}
                </li>
                <li>
                  <PenTool size={16} aria-hidden="true" />
                  {m['svgai.unlimited.point_edit']()}
                </li>
              </ul>
              <p className="us-disclaimer">
                {m['svgai.unlimited.disclaimer']({ brand: brandName })}
              </p>
            </div>
            <UnlimitedSvgStudio />
          </div>
        </section>

        <section className="ink vx-section us-about">
          <div className="ink-inner">
            <div className="vx-head">
              <SectionTitle
                tag={m['svgai.unlimited.about_tag']()}
                title={m['svgai.unlimited.about_title']()}
              />
              <p className="vx-lead">{m['svgai.unlimited.about_text']()}</p>
              <p className="vx-lead">{m['svgai.unlimited.about_text_2']()}</p>
            </div>
            <dl className="us-facts">
              {facts.map(([value, label]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="us-sources">
              <a href={GITHUB_URL} target="_blank" rel="noopener">
                {m['svgai.unlimited.source_github']()}
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
              <a href={HUGGING_FACE_URL} target="_blank" rel="noopener">
                {m['svgai.unlimited.source_hf']()}
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </p>
          </div>
        </section>

        <section className="ink vx-section us-diff">
          <div className="ink-inner">
            <div className="vx-head">
              <SectionTitle
                tag={m['svgai.unlimited.diff_tag']()}
                title={m['svgai.unlimited.diff_title']()}
              />
              <p className="vx-lead">{m['svgai.unlimited.diff_text']()}</p>
            </div>
            <ul className="us-diff-grid">
              {differences.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <span aria-hidden="true">
                    <Icon size={18} strokeWidth={2} />
                  </span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
            <div className="us-choose">
              <article>
                <h3>{m['svgai.unlimited.choose_model_title']()}</h3>
                <p>{m['svgai.unlimited.choose_model_text']()}</p>
              </article>
              <article>
                <h3>{m['svgai.unlimited.choose_trace_title']()}</h3>
                <p>{m['svgai.unlimited.choose_trace_text']()}</p>
                <Link href="/image-to-svg">
                  {m['svgai.seo.image_link']()}
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </article>
              <article>
                <h3>{m['svgai.unlimited.choose_text_title']()}</h3>
                <p>{m['svgai.unlimited.choose_text_text']()}</p>
                <Link href="/ai-vector-generator">
                  {m['svgai.marketing.nav_vector']()}
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </article>
            </div>
          </div>
        </section>

        <section className="ink vx-section us-modes-section">
          <div className="ink-inner us-modes-inner">
            <div>
              <SectionTitle
                tag={m['svgai.unlimited.modes_tag']()}
                title={m['svgai.unlimited.modes_title']()}
              />
              <p className="vx-lead">{m['svgai.unlimited.modes_text']()}</p>
            </div>
            <div className="us-mode-cards">
              <article>
                <span className="us-temp">T = 0</span>
                <h3>{m['svgai.unlimited.mode_exact']()}</h3>
                <p>{m['svgai.unlimited.modes_exact_text']()}</p>
              </article>
              <article>
                <span className="us-temp">T = 0.6</span>
                <h3>{m['svgai.unlimited.mode_natural']()}</h3>
                <p>{m['svgai.unlimited.modes_natural_text']()}</p>
              </article>
            </div>
          </div>
        </section>

        <section className="ink vx-section vx-steps">
          <div className="ink-inner">
            <h2 className="ink-title vx-title vx-steps-title">
              {m['svgai.unlimited.steps_title']()}
            </h2>
            <ol className="vx-step-list">
              {steps.map((step) => (
                <li key={step.n}>
                  <span className="ink-outline" aria-hidden="true">
                    0{step.n}
                  </span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="ink vx-section vx-faq" id="faq">
          <div className="ink-inner vx-faq-inner">
            <div className="vx-faq-head">
              <h2 className="ink-title vx-title">
                {m['svgai.unlimited.faq_title']()}
              </h2>
              <p className="ink-mono">
                {m['svgai.inner.vector.updated']({
                  date: m['svgai.unlimited.updated_date'](),
                })}
              </p>
            </div>
            <div className="vx-faq-list">
              {unlimitedFaq().map((item, index) => (
                <details key={item.question} open={index === 0}>
                  <summary>
                    <span aria-hidden="true">0{index + 1}</span>
                    <h3>{item.question}</h3>
                    <Plus size={18} aria-hidden="true" />
                  </summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <SvgClosing />
      </main>
      <Footer />
    </div>
  );
}
