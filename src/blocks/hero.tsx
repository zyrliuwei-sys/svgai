import type { SvgGeneratorCopy, SvgMode } from '@/types/svg-generator';
import { Sparkles } from 'lucide-react';

import { outlineSvg, svgToDataUrl } from '@/lib/svg-vectorizer';
import { m } from '@/paraglide/messages.js';
import { getSvgSamples } from '@/blocks/svg-sample-content';
import { InkSelection, splitLastWord } from '@/components/ink';
import { SvgGenerator } from '@/components/svg-generator';

import '@/styles/ink-sections.css';

export function Hero({
  mode = 'text',
  page = 'home',
}: {
  mode?: SvgMode;
  page?: 'home' | 'text' | 'image' | 'vector';
}) {
  const allSamples = getSvgSamples();
  // The vector page opens on flat icon, badge and logo samples, which read as vector art.
  const vectorFirst = ['coffee', 'badge', 'origami'];
  const samples =
    page === 'vector'
      ? [
          ...vectorFirst.flatMap((id) =>
            allSamples.filter((sample) => sample.id === id)
          ),
          ...allSamples.filter((sample) => !vectorFirst.includes(sample.id)),
        ]
      : allSamples;
  const copy: SvgGeneratorCopy = {
    trial_used: m['svgai.trial.used'](),
    trial_failed: m['svgai.trial.failed'](),
    trial_free_note: m['svgai.trial.free_note'](),
    trial_used_note: m['svgai.trial.used_note'](),
    trial_processing_note: m['svgai.trial.processing_note'](),
    trial_queue_label: m['svgai.trial.queue_label'](),
    trial_fast_lane: m['svgai.trial.fast_lane'](),
    trial_preview_label: m['svgai.trial.preview_label'](),
    trial_badge: m['svgai.trial.badge'](),
    trial_paywall_title: m['svgai.trial.paywall_title'](),
    trial_paywall_description: m['svgai.trial.paywall_description'](),
    trial_paywall_cta: m['svgai.trial.paywall_cta'](),
    trial_paywall_close: m['svgai.trial.paywall_close'](),
    trial_unlock: m['svgai.trial.unlock'](),
    trial_unlocking: m['svgai.trial.unlocking'](),
    trial_generated: m['svgai.trial.generated'](),
    trial_generate: m['svgai.trial.generate'](),
    trial_continue: m['svgai.trial.continue'](),
    trial_image_paid_note: m['svgai.trial.image_paid_note'](),
    trial_feature_download: m['svgai.trial.feature_download'](),
    trial_feature_once: m['svgai.trial.feature_once'](),
    sign_in_required: m['svgai.generator.sign_in_required'](),
    credits_reserved: m['svgai.generator.credits_reserved'](),
    credit_note: m['svgai.generator.credit_note'](),
    credits_available: m['svgai.generator.credits_available'](),
    availability_loading: m['svgai.generator.availability_loading'](),
    balance_loading: m['svgai.generator.balance_loading'](),
    balance_error: m['svgai.generator.balance_error'](),
    credits_used: m['svgai.generator.credits_used'](),
    get_credits: m['svgai.generator.get_credits'](),
    resume_generation: m['svgai.generator.resume_generation'](),
    still_processing: m['svgai.generator.still_processing'](),
    top_up_required: m['svgai.generator.top_up_required'](),
    failed_refunded: m['svgai.generator.failed_refunded'](),
    text_tab: m['svgai.generator.text_tab'](),
    image_tab: m['svgai.generator.image_tab'](),
    input_modes: m['svgai.generator.input_modes'](),
    prompt_label: m['svgai.generator.prompt_label'](),
    prompt_placeholder: m['svgai.generator.prompt_placeholder'](),
    try_prompt: m['svgai.generator.try_prompt'](),
    style_label: m['svgai.generator.style_label'](),
    style_illustration: m['svgai.generator.style_illustration'](),
    style_icon: m['svgai.generator.style_icon'](),
    style_logo: m['svgai.generator.style_logo'](),
    'style_line-art': m['svgai.generator.style_line_art'](),
    aspect_label: m['svgai.generator.aspect_label'](),
    aspect_square: m['svgai.generator.aspect_square'](),
    aspect_landscape: m['svgai.generator.aspect_landscape'](),
    aspect_portrait: m['svgai.generator.aspect_portrait'](),
    generate: m['svgai.generator.generate'](),
    vectorize: m['svgai.generator.vectorize'](),
    generating: m['svgai.generator.generating'](),
    text_note: m['svgai.generator.text_note'](),
    image_note: m['svgai.generator.image_note'](),
    output_modes: m['svgai.generator.output_modes'](),
    view_preview: m['svgai.generator.view_preview'](),
    view_outline: m['svgai.generator.view_outline'](),
    view_code: m['svgai.generator.view_code'](),
    sample_label: m['svgai.generator.sample_label'](),
    result_label: m['svgai.generator.result_label'](),
    svg_code: m['svgai.generator.svg_code'](),
    preview_alt: m['svgai.generator.preview_alt'](),
    zoom_out: m['svgai.generator.zoom_out'](),
    zoom_in: m['svgai.generator.zoom_in'](),
    reset_zoom: m['svgai.generator.reset_zoom'](),
    palette_label: m['svgai.generator.palette_label'](),
    edit_color: m['svgai.generator.edit_color'](),
    paths: m['svgai.generator.paths'](),
    copy_svg: m['svgai.generator.copy_svg'](),
    copy_code: m['svgai.generator.copy_code'](),
    copied: m['svgai.generator.copied'](),
    download: m['svgai.generator.download'](),
    image_label: m['svgai.generator.image_label'](),
    remove_image: m['svgai.generator.remove_image'](),
    uploaded_image: m['svgai.generator.uploaded_image'](),
    change_image: m['svgai.generator.change_image'](),
    drop_title: m['svgai.generator.drop_title'](),
    drop_subtitle: m['svgai.generator.image_paste'](),
    browse_files: m['svgai.generator.browse_files'](),
    colors_label: m['svgai.generator.colors_label'](),
    colors_unit: m['svgai.generator.colors_unit'](),
    conversion_method: m['svgai.generator.conversion_method'](),
    direct_trace: m['svgai.generator.direct_trace'](),
    ai_illustration: m['svgai.generator.ai_illustration'](),
    ai_image_note: m['svgai.generator.ai_image_note'](),
    remove_photo_background: m['svgai.generator.remove_photo_background'](),
    remove_background: m['svgai.generator.remove_background'](),
    upload_required: m['svgai.generator.upload_required'](),
    invalid_file: m['svgai.generator.invalid_file'](),
    file_too_large: m['svgai.generator.file_too_large'](),
    prompt_required: m['svgai.generator.prompt_required'](),
    generation_error: m['svgai.generator.generation_error'](),
    copy_error: m['svgai.generator.copy_error'](),
    model_unavailable: m['svgai.generator.model_unavailable'](),
    success: m['svgai.generator.success'](),
    expand_preview: m['svgai.generator.expand_preview'](),
    expanded_title: m['svgai.generator.expanded_title'](),
    close_preview: m['svgai.generator.close_preview'](),
    expanded_description: m['svgai.generator.expanded_description'](),
  };
  const heading = {
    home: {
      start: m['svgai.hero.title_start'](),
      end: m['svgai.hero.title_end'](),
      subtitle: m['svgai.hero.subtitle'](),
    },
    text: {
      start: m['svgai.inner.text.heading'](),
      end: m['svgai.inner.text.emphasis'](),
      subtitle: m['svgai.inner.text.subtitle'](),
    },
    image: {
      start: m['svgai.inner.image.heading'](),
      end: m['svgai.inner.image.emphasis'](),
      subtitle: m['svgai.inner.image.subtitle'](),
    },
    vector: {
      start: m['svgai.inner.vector.heading'](),
      end: m['svgai.inner.vector.emphasis'](),
      subtitle: m['svgai.inner.vector.subtitle'](),
    },
  }[page];
  const titleStart = heading.start;
  const [emphasisStart, emphasisEnd] = splitLastWord(heading.end);
  const sticker = (id: string, outline = false) => {
    const sample = allSamples.find((item) => item.id === id);
    if (!sample) return undefined;
    return svgToDataUrl(outline ? outlineSvg(sample.svg) : sample.svg);
  };
  const stickers = [
    { id: 'botanical', className: 'vm-sticker--botanical' },
    { id: 'orbit', className: 'vm-sticker--orbit', outline: true },
    { id: 'fox', className: 'vm-sticker--fox' },
    { id: 'pixel', className: 'vm-sticker--pixel' },
  ];
  const frame = sticker('coffee', true);

  return (
    <section id="generator" className="ink vm-hero">
      <div className="vm-hero-orbits" aria-hidden="true" />
      <div className="vm-hero-stickers" aria-hidden="true">
        {stickers.map((item) => {
          const src = sticker(item.id, item.outline);
          return src ? (
            <div key={item.id} className={`vm-sticker ${item.className}`}>
              <img src={src} alt="" />
            </div>
          ) : null;
        })}
        {frame && (
          <div className="vm-sticker vm-sticker--frame">
            <i />
            <i />
            <i />
            <i />
            <img src={frame} alt="" />
          </div>
        )}
      </div>
      <div className="ink-inner">
        <div className="vm-hero-intro">
          <div className="ink-tag vm-hero-kicker">
            <span>
              <Sparkles size={12} strokeWidth={2.4} />
            </span>
            {m['svgai.hero.eyebrow']()}
          </div>
          <h1 className="ink-title">
            <span className="vm-hero-line">{titleStart}</span>{' '}
            <span className="vm-hero-line">
              <span className="vm-hero-lime">{emphasisStart}</span>
              <InkSelection>
                <span className="vm-hero-outline">{emphasisEnd}</span>
              </InkSelection>
            </span>
          </h1>
          <p>
            {heading.subtitle}
            <span className="vm-hero-caret" aria-hidden="true" />
          </p>
        </div>
        <SvgGenerator
          comparisonCopy={{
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
          key={mode}
          copy={copy}
          samples={samples}
          initialMode={mode}
          formatTrialCredits={(credits) =>
            m['svgai.trial.paywall_credits']({ credits })
          }
        />
      </div>
    </section>
  );
}
