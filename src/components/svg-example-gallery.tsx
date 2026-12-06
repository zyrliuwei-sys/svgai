import { useId, useMemo, useState, type CSSProperties } from 'react';
import type { SvgSample, SvgStyle } from '@/types/svg-generator';
import { ArrowRight, ChevronsLeftRight } from 'lucide-react';

import { getSvgStats, outlineSvg, svgToDataUrl } from '@/lib/svg-vectorizer';
import { InkStar, splitLastWord } from '@/components/ink';
import {
  SvgComparison,
  type SvgComparisonCopy,
} from '@/components/svg-comparison';

import '@/styles/svg-example-gallery.css';

type GalleryFilter = 'all' | SvgStyle;
type GallerySample = SvgSample & { title: string };
type Shape = 'circle' | 'arch' | 'square';

export interface SvgExampleGalleryCopy {
  title: string;
  description: string;
  filterLabel: string;
  filters: { id: GalleryFilter; label: string }[];
  comparison: SvgComparisonCopy;
  openExample: (title: string) => string;
  results: (count: number) => string;
}

/** Shape per example in the full gallery: rows of four that alternate circles with arches and squares. */
const LAYOUT: Shape[] = [
  'arch',
  'circle',
  'arch',
  'circle',
  'circle',
  'square',
  'circle',
  'square',
  'circle',
  'square',
  'circle',
  'square',
  'circle',
  'arch',
  'square',
  'circle',
];
const FILTERED: Shape[] = ['circle', 'arch', 'square'];
const GROUNDS = [
  '#FFFFFF',
  '#D7FF3D',
  '#F3F1EA',
  '#3B5BFF',
  '#E9EDFF',
  '#FFFFFF',
  '#F4FBD9',
  '#FFD9C7',
];

export function SvgExampleGallery({
  samples,
  copy,
  onSelect,
  standalone = false,
}: {
  samples: GallerySample[];
  copy: SvgExampleGalleryCopy;
  onSelect: (id: string) => void;
  standalone?: boolean;
}) {
  const titleId = useId();
  const gridId = useId();
  const [filter, setFilter] = useState<GalleryFilter>('all');
  const artwork = useMemo(
    () =>
      samples.map((sample, index) => ({
        ...sample,
        index,
        dimensions: getSvgStats(sample.svg),
        colorUrl: svgToDataUrl(sample.svg),
        outlineUrl: svgToDataUrl(outlineSvg(sample.svg)),
      })),
    [samples]
  );
  const visible = artwork.filter(
    (sample) => filter === 'all' || sample.style === filter
  );
  const Heading = standalone ? 'h1' : 'h2';
  const [titleStart, titleEnd] = splitLastWord(copy.title, 3);
  const marquee = samples.map((sample) => sample.title);

  return (
    <section id="examples" aria-labelledby={titleId} className="ink vm-gallery">
      <span className="vm-gallery-count" aria-hidden="true">
        {samples.length}
      </span>
      <div className="ink-inner">
        <header className="vm-gallery-header">
          <Heading id={titleId} className="ink-title vm-gallery-title">
            {titleStart}
            <span className="ink-outline">{titleEnd}</span>
          </Heading>
          <p className="ink-mono">{copy.description}</p>
        </header>
        <div className="vm-gallery-toolbar">
          <div className="ink-pills" role="group" aria-label={copy.filterLabel}>
            {copy.filters.map((item) => {
              const count =
                item.id === 'all'
                  ? artwork.length
                  : artwork.filter((sample) => sample.style === item.id).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={filter === item.id}
                  aria-controls={gridId}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                  <span aria-hidden="true">{count}</span>
                </button>
              );
            })}
          </div>
          <p className="vm-gallery-hint">
            <ChevronsLeftRight size={16} aria-hidden="true" />
            {copy.comparison.hint}
          </p>
        </div>
      </div>

      <div className="vm-gallery-marquee" aria-hidden="true">
        <div className="vm-gallery-track">
          {[...marquee, ...marquee].map((title, index) => (
            <span key={index}>
              {title}
              <InkStar />
            </span>
          ))}
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {copy.results(visible.length)}
      </p>
      <div id={gridId} className="ink-inner vm-gallery-grid">
        {visible.map((sample, position) => {
          const shape =
            filter === 'all'
              ? LAYOUT[sample.index % LAYOUT.length]
              : FILTERED[position % FILTERED.length];
          return (
            <article
              key={sample.id}
              className={`vm-shot vm-shot--${shape}`}
              style={
                {
                  '--ground': GROUNDS[sample.index % GROUNDS.length],
                } as CSSProperties
              }
            >
              <SvgComparison
                className="vm-shot-compare"
                colorSrc={sample.colorUrl}
                outlineSrc={sample.outlineUrl}
                alt={sample.title}
                width={sample.dimensions.width}
                height={sample.dimensions.height}
                copy={copy.comparison}
                loading="lazy"
              />
              <span className="vm-shot-number" aria-hidden="true">
                {String(sample.index + 1).padStart(2, '0')}
              </span>
              {shape === 'square' && (
                <span className="vm-shot-chips" aria-hidden="true">
                  <span>{copy.comparison.color}</span>
                  <span>{copy.comparison.outline}</span>
                </span>
              )}
              <button
                type="button"
                className="vm-shot-caption"
                aria-label={copy.openExample(sample.title)}
                onClick={() => onSelect(sample.id)}
              >
                <span>
                  <strong>{sample.title}</strong>
                  <span>{sample.category}</span>
                </span>
                <span className="vm-shot-go" aria-hidden="true">
                  <ArrowRight size={15} strokeWidth={2.2} />
                </span>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
