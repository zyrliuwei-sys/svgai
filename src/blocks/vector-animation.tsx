import {
  ArrowRight,
  Clapperboard,
  Copy,
  Globe,
  MessageCircle,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';

import { Link } from '@/core/i18n/navigation';
import { brandName } from '@/config/brand';
import { SVG_IMAGE_CREDITS } from '@/config/generation';
import { m } from '@/paraglide/messages.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { Breadcrumb } from '@/blocks/svg-inner-pages';
import { SvgClosing } from '@/blocks/svg-story';
import { VectorAnimationStudio } from '@/blocks/vector-animation-studio';
import { splitLastWord } from '@/components/ink';

import '@/styles/ink.css';
import '@/styles/vector-page.css';
import '@/styles/vector-animation.css';

/** FAQ entries, shared by the page and its FAQPage structured data. */
export function animationFaq() {
  const brand = { brand: brandName };
  return [
    [m['svgai.animate.faq_1_q'](), m['svgai.animate.faq_1_a']()],
    [
      m['svgai.animate.faq_2_q'](),
      m['svgai.animate.faq_2_a']({ ...brand, credits: SVG_IMAGE_CREDITS }),
    ],
    [m['svgai.animate.faq_3_q'](), m['svgai.animate.faq_3_a'](brand)],
    [m['svgai.animate.faq_4_q'](), m['svgai.animate.faq_4_a']()],
    [m['svgai.animate.faq_5_q'](), m['svgai.animate.faq_5_a']()],
    [m['svgai.animate.faq_6_q'](), m['svgai.animate.faq_6_a']()],
    [m['svgai.animate.faq_7_q'](), m['svgai.animate.faq_7_a']()],
    [m['svgai.animate.faq_8_q'](), m['svgai.animate.faq_8_a']()],
  ].map(([question, answer]) => ({ question, answer }));
}

async function copyPrompt(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(m['svgai.animate.copied']());
  } catch {
    toast.error(m['svgai.animate.copy_failed']());
  }
}

export function VectorAnimationPage() {
  const [headStart, headEnd] = splitLastWord(m['svgai.animate.heading']());
  const prompts = [
    [
      m['svgai.animate.prompt_original_label'](),
      m['svgai.animate.prompt_original'](),
    ],
    [
      m['svgai.animate.prompt_controls_label'](),
      m['svgai.animate.prompt_controls'](),
    ],
    [m['svgai.animate.prompt_duo_label'](), m['svgai.animate.prompt_duo']()],
    [m['svgai.animate.prompt_fix_label'](), m['svgai.animate.prompt_fix']()],
  ];
  const rows = [
    [
      m['svgai.animate.row_look'](),
      m['svgai.animate.row_look_ai'](),
      m['svgai.animate.row_look_here'](),
    ],
    [
      m['svgai.animate.row_access'](),
      m['svgai.animate.row_access_ai'](),
      m['svgai.animate.row_access_here'](),
    ],
    [
      m['svgai.animate.row_sound'](),
      m['svgai.animate.row_sound_ai'](),
      m['svgai.animate.row_sound_here'](),
    ],
    [
      m['svgai.animate.row_file'](),
      m['svgai.animate.row_file_ai'](),
      m['svgai.animate.row_file_here'](),
    ],
  ];
  const steps = [
    [m['svgai.animate.step_1_title'](), m['svgai.animate.step_1_text']()],
    [m['svgai.animate.step_2_title'](), m['svgai.animate.step_2_text']()],
    [m['svgai.animate.step_3_title'](), m['svgai.animate.step_3_text']()],
  ];
  const formats = [
    {
      icon: Clapperboard,
      title: m['svgai.animate.format_video_title'](),
      text: m['svgai.animate.format_video_text'](),
    },
    {
      icon: MessageCircle,
      title: m['svgai.animate.format_gif_title'](),
      text: m['svgai.animate.format_gif_text'](),
    },
    {
      icon: Globe,
      title: m['svgai.animate.format_svg_title'](),
      text: m['svgai.animate.format_svg_text'](),
    },
  ];

  return (
    <div className="svgai-page svg-inner-page">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Breadcrumb label={m['svgai.marketing.nav_animate']()} />

        <section className="ink va-hero" aria-labelledby="animate-heading">
          <div className="ink-inner">
            <div className="va-hero-copy">
              <h1 id="animate-heading" className="ink-title">
                {headStart} <span className="ink-outline">{headEnd}</span>
              </h1>
              <p>{m['svgai.animate.subtitle']()}</p>
            </div>
            <VectorAnimationStudio />
          </div>
        </section>

        <section className="ink vx-section vx-steps">
          <div className="ink-inner">
            <h2 className="ink-title vx-title vx-steps-title">
              {m['svgai.animate.steps_title']()}
            </h2>
            <ol className="vx-step-list">
              {steps.map(([title, text], index) => (
                <li key={title}>
                  <span className="ink-outline" aria-hidden="true">
                    0{index + 1}
                  </span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="ink vx-section" id="prompt">
          <div className="ink-inner">
            <div className="vx-head">
              <h2 className="ink-title vx-title">
                {m['svgai.animate.prompt_title']()}
              </h2>
              <p className="vx-lead">{m['svgai.animate.prompt_text']()}</p>
            </div>
            <div className="va-prompts">
              {prompts.map(([label, text]) => (
                <figure key={label}>
                  <figcaption>{label}</figcaption>
                  <blockquote>{text}</blockquote>
                  <button
                    type="button"
                    className="va-button"
                    onClick={() => void copyPrompt(text)}
                  >
                    <Copy size={15} aria-hidden="true" />
                    {m['svgai.animate.copy']()}
                  </button>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section className="ink vx-section">
          <div className="ink-inner">
            <div className="vx-head">
              <h2 className="ink-title vx-title">
                {m['svgai.animate.compare_title']()}
              </h2>
              <p className="vx-lead">{m['svgai.animate.compare_text']()}</p>
            </div>
            <div className="va-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col">
                      {m['svgai.animate.compare_head_what']()}
                    </th>
                    <th scope="col">{m['svgai.animate.compare_head_ai']()}</th>
                    <th scope="col">
                      {m['svgai.animate.compare_head_here']()}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([name, ai, here]) => (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      <td>{ai}</td>
                      <td>{here}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="ink vx-section">
          <div className="ink-inner">
            <div className="vx-head">
              <h2 className="ink-title vx-title">
                {m['svgai.animate.formats_title']()}
              </h2>
            </div>
            <ul className="va-formats">
              {formats.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon size={24} strokeWidth={1.8} aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="ink vx-section">
          <div className="ink-inner va-about">
            <div>
              <h2 className="ink-title vx-title">
                {m['svgai.animate.about_title']()}
              </h2>
              <p className="vx-lead">{m['svgai.animate.about_text']()}</p>
              <p className="vx-lead">{m['svgai.animate.about_text_2']()}</p>
            </div>
            <div className="va-own">
              <h3>{m['svgai.animate.own_title']()}</h3>
              <div>
                <h4>{m['svgai.animate.own_text_title']()}</h4>
                <p>{m['svgai.animate.own_text_text']()}</p>
                <Link href="/text-to-svg">
                  {m['svgai.marketing.nav_text']()}
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
              <div>
                <h4>{m['svgai.animate.own_image_title']()}</h4>
                <p>{m['svgai.animate.own_image_text']()}</p>
                <Link href="/image-to-svg">
                  {m['svgai.marketing.nav_image']()}
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="ink vx-section vx-faq" id="faq">
          <div className="ink-inner vx-faq-inner">
            <div className="vx-faq-head">
              <h2 className="ink-title vx-title">
                {m['svgai.animate.faq_title']()}
              </h2>
              <p className="ink-mono">
                {m['svgai.inner.vector.updated']({
                  date: m['svgai.animate.updated_date'](),
                })}
              </p>
            </div>
            <div className="vx-faq-list">
              {animationFaq().map((item, index) => (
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
