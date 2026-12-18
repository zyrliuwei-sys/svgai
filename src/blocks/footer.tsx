import { ArrowUpRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { envConfigs } from '@/config';
import { m } from '@/paraglide/messages.js';
import { FooterBadgeList } from '@/components/footer-badge-list';

export function Footer() {
  return (
    <footer className="svgai-footer">
      <div className="svgai-container">
        <div className="svgai-footer-top">
          <div className="svgai-footer-brand">
            <Link className="svgai-brand" href="/">
              <img
                src={envConfigs.app_logo || '/logo.svg'}
                alt=""
                width={29}
                height={29}
                loading="lazy"
              />
              <span>{envConfigs.app_name}</span>
            </Link>
            <p>{m['svgai.marketing.footer_tagline']()}</p>
          </div>
          <div className="svgai-footer-links">
            <h3>{m['svgai.marketing.footer_product']()}</h3>
            <Link href="/text-to-svg">
              {m['svgai.marketing.nav_text']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/image-to-svg">
              {m['svgai.marketing.nav_image']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/ai-vector-generator">
              {m['svgai.marketing.nav_vector']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/unlimited-svg">
              {m['svgai.marketing.nav_unlimited']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/make-a-vector-animation">
              {m['svgai.marketing.nav_animate']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/examples">
              {m['svgai.marketing.nav_examples']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/how-it-works">
              {m['svgai.marketing.nav_how']()}
              <ArrowUpRight size={12} />
            </Link>
          </div>
          <div className="svgai-footer-links">
            <h3>{m['svgai.marketing.footer_information']()}</h3>
            <Link href="/guides">
              {m['guides.nav']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/blog">
              {m['landing.footer.blog']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/#faq">
              {m['svgai.marketing.nav_faq']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/pricing">
              {m['landing.nav.pricing']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/privacy-policy">
              {m['svgai.marketing.footer_privacy']()}
              <ArrowUpRight size={12} />
            </Link>
            <Link href="/terms-of-service">
              {m['svgai.marketing.footer_terms']()}
              <ArrowUpRight size={12} />
            </Link>
            <a
              href={`mailto:${m['svgai.support.email']()}`}
              aria-label={m['svgai.support.label']()}
            >
              {m['svgai.support.email']()}
              <ArrowUpRight size={12} />
            </a>
          </div>
        </div>
        <FooterBadgeList className="mb-7" />
        <div className="svgai-footer-bottom">
          <p>
            © {new Date().getFullYear()} {envConfigs.app_name}.{' '}
            {m['svgai.marketing.footer_copyright']()}
          </p>
          <p>{m['svgai.marketing.footer_note']()}</p>
        </div>
      </div>
    </footer>
  );
}
