import {
  ArrowRight,
  ArrowUpRight,
  Layers,
  Maximize2,
  PenTool,
  Plus,
} from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { brandName } from '@/config/brand';
import { getSvgStats, outlineSvg, svgToDataUrl } from '@/lib/svg-vectorizer';
import { m } from '@/paraglide/messages.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { Hero } from '@/blocks/hero';
import { Breadcrumb } from '@/blocks/svg-inner-pages';
import { getSvgSamples } from '@/blocks/svg-sample-content';
import { SvgClosing } from '@/blocks/svg-story';
import { splitLastWord } from '@/components/ink';
import { SvgComparison } from '@/components/svg-comparison';

import '@/styles/ink.css';
import '@/styles/vector-page.css';

/** FAQ entries, shared by the page and its FAQPage structured data. */
export function vectorFaq() {
  return [
    [m['svgai.inner.vector.faq_1_q'](), m['svgai.inner.vector.faq_1_a']()],
    [m['svgai.inner.vector.faq_2_q'](), m['svgai.inner.vector.faq_2_a']()],
    [m['svgai.inner.vector.faq_3_q'](), m['svgai.inner.vector.faq_3_a']()],
    [
      m['svgai.inner.vector.faq_4_q'](),
      m['svgai.inner.vector.faq_4_a']({ brand: brandName }),
    ],
    [
      m['svgai.inner.vector.faq_5_q'](),
      m['svgai.inner.vector.faq_5_a']({ brand: brandName }),
    ],
    [m['svgai.inner.vector.faq_6_q'](), m['svgai.inner.vector.faq_6_a']()],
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

export function AiVectorGeneratorPage() {
  const samples = getSvgSamples();
  const byId = (id: string) => samples.find((sample) => sample.id === id);
  const feature = byId('coffee');
  const featureSize = feature ? getSvgStats(feature.svg) : undefined;
  const uses = [
    {
      id: 'botanical',
      shape: 'circle',
      title: m['svgai.inner.vector.use_illustration_title'](),
      text: m['svgai.inner.vector.use_illustration_text'](),
    },
    {
      id: 'coffee',
      shape: 'square',
      title: m['svgai.inner.vector.use_icon_title'](),
      text: m['svgai.inner.vector.use_icon_text'](),
    },
    {
      id: 'origami',
      shape: 'arch',
      title: m['svgai.inner.vector.use_logo_title'](),
      text: m['svgai.inner.vector.use_logo_text'](),
    },
    {
      id: 'bauhaus',
      shape: 'square',
      title: m['svgai.inner.vector.use_poster_title'](),
      text: m['svgai.inner.vector.use_poster_text'](),
    },
    {
      id: 'badge',
      shape: 'circle',
      title: m['svgai.inner.vector.use_print_title'](),
      text: m['svgai.inner.vector.use_print_text'](),
    },
  ];
  const points = [
    {
      icon: Maximize2,
      title: m['svgai.inner.vector.scale_point_size_title'](),
      text: m['svgai.inner.vector.scale_point_size_text'](),
    },
    {
      icon: PenTool,
      title: m['svgai.inner.vector.scale_point_paths_title'](),
      text: m['svgai.inner.vector.scale_point_paths_text'](),
    },
    {
      icon: Layers,
      title: m['svgai.inner.vector.scale_point_colors_title'](),
      text: m['svgai.inner.vector.scale_point_colors_text'](),
    },
  ];
  const apps = [
    m['svgai.inner.vector.formats_app_illustrator'](),
    m['svgai.inner.vector.formats_app_figma'](),
    m['svgai.inner.vector.formats_app_inkscape'](),
    m['svgai.inner.vector.formats_app_affinity'](),
    m['svgai.inner.vector.formats_app_canva'](),
    m['svgai.inner.vector.formats_app_browser'](),
  ];
  const steps = [
    {
      n: 1,
      title: m['svgai.inner.vector.step_1_title'](),
      text: m['svgai.inner.vector.step_1_text'](),
    },
    {
      n: 2,
      title: m['svgai.inner.vector.step_2_title'](),
      text: m['svgai.inner.vector.step_2_text'](),
    },
    {
      n: 3,
      title: m['svgai.inner.vector.step_3_title'](),
      text: m['svgai.inner.vector.step_3_text'](),
    },
  ];

  return (
    <div className="svgai-page svg-inner-page">
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Breadcrumb label={m['svgai.marketing.nav_vector']()} />
        <Hero page="vector" />

        <section className="ink vx-section vx-scale">
          <div className="ink-inner vx-scale-inner">
            <div className="vx-scale-copy">
              <SectionTitle
                tag={m['svgai.inner.vector.scale_tag']()}
                title={m['svgai.inner.vector.scale_title']()}
              />
              <p className="vx-lead">{m['svgai.inner.vector.scale_text']()}</p>
              <ul className="vx-points">
                {points.map(({ icon: Icon, title, text }) => (
                  <li key={title}>
                    <span aria-hidden="true">
                      <Icon size={18} strokeWidth={2} />
                    </span>
                    <div>
                      <h3>{title}</h3>
                      <p>{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            {feature && (
              <div className="vx-scale-art">
                <SvgComparison
                  className="vx-scale-compare"
                  colorSrc={svgToDataUrl(feature.svg)}
                  outlineSrc={svgToDataUrl(outlineSvg(feature.svg))}
                  alt={feature.title}
                  width={featureSize?.width ?? 1024}
                  height={featureSize?.height ?? 1024}
                  loading="lazy"
                  copy={{
                    color: m['svgai.gallery.color'](),
                    outline: m['svgai.gallery.outline'](),
                    hint: m['svgai.compare.hint'](),
                    label: (title) => m['svgai.compare.label']({ title }),
                    valueText: (percent) =>
                      m['svgai.compare.value']({
                        color: percent,
                        outline: 100 - percent,
                      }),
                  }}
                />
              </div>
            )}
          </div>
        </section>

        <section className="ink vx-section vx-uses">
          <div className="ink-inner">
            <div className="vx-head">
              <SectionTitle
                tag={m['svgai.inner.vector.uses_tag']()}
                title={m['svgai.inner.vector.uses_title']()}
              />
              <p className="vx-lead">{m['svgai.inner.vector.uses_text']()}</p>
            </div>
            <div className="vx-use-grid">
              {uses.map((use) => {
                const sample = byId(use.id);
                if (!sample) return null;
                return (
                  <article key={use.id} className="vx-use">
                    <div className={`vx-use-art vx-use-art--${use.shape}`}>
                      <img
                        src={svgToDataUrl(sample.svg)}
                        alt={sample.title}
                        width={160}
                        height={160}
                        loading="lazy"
                      />
                    </div>
                    <h3>{use.title}</h3>
                    <p>{use.text}</p>
                    <figure className="vx-prompt">
                      <figcaption>
                        {m['svgai.inner.vector.uses_prompt']()}
                      </figcaption>
                      <blockquote>{sample.prompt}</blockquote>
                    </figure>
                  </article>
                );
              })}
              <Link href="/examples" className="vx-use vx-use--more">
                <span aria-hidden="true">
                  <Plus size={28} />
                </span>
                {m['svgai.marketing.nav_examples']()}
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="ink vx-section vx-made">
          <div className="ink-inner">
            <div className="vx-head">
              <SectionTitle
                tag={m['svgai.inner.vector.made_tag']()}
                title={m['svgai.inner.vector.made_title']()}
              />
            </div>
            <div className="vx-made-grid">
              <article className="vx-made-card vx-made-card--text">
                <h3>{m['svgai.inner.vector.made_text_title']()}</h3>
                <p>
                  {m['svgai.inner.vector.made_text_text']({
                    brand: brandName,
                  })}
                </p>
                <Link href="/text-to-svg">
                  {m['svgai.seo.text_link']()}
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </article>
              <article className="vx-made-card vx-made-card--image">
                <h3>{m['svgai.inner.vector.made_image_title']()}</h3>
                <p>{m['svgai.inner.vector.made_image_text']()}</p>
                <Link href="/image-to-svg">
                  {m['svgai.seo.image_link']()}
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </article>
            </div>
          </div>
        </section>

        <section className="ink vx-section vx-formats">
          <div className="ink-inner vx-formats-inner">
            <div>
              <SectionTitle
                tag={m['svgai.inner.vector.formats_tag']()}
                title={m['svgai.inner.vector.formats_title']()}
              />
              <p className="vx-lead">
                {m['svgai.inner.vector.formats_text']()}
              </p>
              <ul className="vx-apps">
                {apps.map((app) => (
                  <li key={app}>{app}</li>
                ))}
              </ul>
            </div>
            <aside className="vx-convert">
              <h3>{m['svgai.inner.vector.formats_convert_title']()}</h3>
              <p>
                {m['svgai.inner.vector.formats_convert_text']({
                  brand: brandName,
                })}
              </p>
            </aside>
          </div>
        </section>

        <section className="ink vx-section vx-steps">
          <div className="ink-inner">
            <h2 className="ink-title vx-title vx-steps-title">
              {m['svgai.inner.vector.steps_title']()}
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
            <Link
              href="/how-it-works"
              className="ink-link-dashed vx-steps-link"
            >
              {m['svgai.inner.vector.steps_link']()}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="ink vx-section vx-faq" id="faq">
          <div className="ink-inner vx-faq-inner">
            <div className="vx-faq-head">
              <h2 className="ink-title vx-title">
                {m['svgai.inner.vector.faq_title']()}
              </h2>
              <p className="ink-mono">
                {m['svgai.inner.vector.updated']({
                  date: m['svgai.inner.vector.updated_date'](),
                })}
              </p>
            </div>
            <div className="vx-faq-list">
              {vectorFaq().map((item, index) => (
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
