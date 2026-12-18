import { createFileRoute } from '@tanstack/react-router';

import { brandName } from '@/config/brand';
import { SITE_URL } from '@/config/site';
import { productPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { animationFaq, VectorAnimationPage } from '@/blocks/vector-animation';

export const Route = createFileRoute('/make-a-vector-animation')({
  head: () =>
    productPageHead({
      path: '/make-a-vector-animation',
      title: m['svgai.animate.title']({ brand: brandName }),
      description: m['svgai.animate.description'](),
      breadcrumb: m['svgai.animate.heading'](),
      application: true,
      image: `${SITE_URL}/imgs/make-a-vector-animation/social-card.png`,
      imageIsCard: true,
      faq: animationFaq(),
    }),
  component: VectorAnimationPage,
});
