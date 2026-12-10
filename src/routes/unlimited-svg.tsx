import { createFileRoute } from '@tanstack/react-router';

import { brandName } from '@/config/brand';
import { SITE_URL } from '@/config/site';
import { productPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { unlimitedFaq, UnlimitedSvgPage } from '@/blocks/unlimited-svg';

export const Route = createFileRoute('/unlimited-svg')({
  head: () =>
    productPageHead({
      path: '/unlimited-svg',
      title: m['svgai.unlimited.title']({ brand: brandName }),
      description: m['svgai.unlimited.description'](),
      breadcrumb: m['svgai.marketing.nav_unlimited'](),
      application: true,
      image: `${SITE_URL}/imgs/unlimited-svg/social-card.png`,
      imageIsCard: true,
      faq: unlimitedFaq(),
    }),
  component: UnlimitedSvgPage,
});
