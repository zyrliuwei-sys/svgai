import { useId, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { m } from '@/paraglide/messages.js';
import { splitLastWord } from '@/components/ink';
import type { BlogPost } from '@/content/posts';

import '@/styles/svg-guides.css';

const number = (index: number) => String(index + 1).padStart(2, '0');

/** A fanned deck previewing the selected guide, beside a numbered list. Drawn for an ink background. */
export function GuideShelf({
  guides,
  headingLevel,
}: {
  guides: BlogPost[];
  headingLevel: 2 | 3;
}) {
  const [selectedSlug, setSelectedSlug] = useState(guides[0]?.slug);
  const [showExample, setShowExample] = useState(false);
  const preview = useRef<HTMLElement>(null);
  const previewId = useId();
  const activeIndex = Math.max(
    0,
    guides.findIndex((guide) => guide.slug === selectedSlug)
  );
  const active = guides[activeIndex];
  if (!active) return null;

  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const cover = active.image
    ? { src: active.image, alt: active.title, ...active.imageDetails }
    : undefined;
  const example = active.guideExample;
  const showCoverAndExample = Boolean(cover && example);
  const image = (showExample ? example : cover) ?? cover ?? example;
  const behind = [1, 2]
    .map((step) => guides[(activeIndex + step) % guides.length])
    .filter((guide) => guide && guide.slug !== active.slug && guide.image);

  function select(slug: string) {
    setSelectedSlug(slug);
    setShowExample(false);
  }

  return (
    <div className="vm-shelf">
      <figure className="vm-deck" id={previewId} ref={preview}>
        {behind.map((guide, index) => (
          <div
            key={guide.slug}
            className={`vm-deck-back vm-deck-back--${index + 1}`}
            aria-hidden="true"
          >
            <img src={guide.image} alt="" loading="lazy" decoding="async" />
          </div>
        ))}
        <div className="vm-deck-card">
          <div className="vm-deck-art">
            {image ? (
              <img key={image.src} {...image} loading="lazy" decoding="async" />
            ) : (
              <p>{active.title}</p>
            )}
            {showCoverAndExample && (
              <div
                className="vm-deck-switch"
                role="group"
                aria-label={m['guides.preview_label']()}
              >
                <button
                  type="button"
                  aria-pressed={!showExample}
                  onClick={() => setShowExample(false)}
                >
                  {m['guides.preview_cover']()}
                </button>
                <button
                  type="button"
                  aria-pressed={showExample}
                  onClick={() => setShowExample(true)}
                >
                  {m['guides.preview_example']()}
                </button>
              </div>
            )}
          </div>
          <figcaption className="vm-deck-foot">
            <p>{active.title}</p>
            <Link
              className="ink-button"
              href={`/blog/${active.slug}`}
              aria-label={m['guides.read_named_guide']({ title: active.title })}
            >
              {m['guides.read_guide']()}
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </figcaption>
        </div>
        <span className="vm-deck-stamp" aria-hidden="true">
          {number(activeIndex)}
        </span>
      </figure>
      <ul className="vm-shelf-list">
        {guides.map((guide, index) => (
          <li
            key={guide.slug}
            data-selected={guide.slug === active.slug}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') select(guide.slug);
            }}
          >
            <button
              type="button"
              className="vm-shelf-number"
              aria-label={m['guides.preview_action']({ title: guide.title })}
              aria-controls={previewId}
              aria-pressed={guide.slug === active.slug}
              onClick={() => {
                select(guide.slug);
                if (!window.matchMedia('(min-width: 56rem)').matches) {
                  preview.current?.scrollIntoView({ block: 'start' });
                }
              }}
            >
              {number(index)}
            </button>
            <Link className="vm-shelf-link" href={`/blog/${guide.slug}`}>
              <Heading>{guide.title}</Heading>
              <p>{guide.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Guides({ guides }: { guides: BlogPost[] }) {
  if (!guides.length) return null;
  const [titleStart, titleEnd] = splitLastWord(m['guides.title']());

  return (
    <section
      id="guides"
      aria-labelledby="home-guides-title"
      className="ink vm-guides scroll-mt-24"
    >
      <div className="ink-inner">
        <div className="vm-guides-header">
          <div>
            <h2 id="home-guides-title" className="ink-title">
              {titleStart}
              <span className="ink-outline">{titleEnd}</span>
            </h2>
            <p className="ink-mono">{m['guides.description']()}</p>
          </div>
          <Link href="/guides" className="ink-link-dashed">
            {m['guides.view_all']()}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <GuideShelf guides={guides} headingLevel={3} />
      </div>
    </section>
  );
}
