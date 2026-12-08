import { createFileRoute } from '@tanstack/react-router';

import { brandName } from '@/config/brand';
import { SITE_URL } from '@/config/site';
import { productPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { AiVectorGeneratorPage, vectorFaq } from '@/blocks/ai-vector-generator';

export const Route = createFileRoute('/ai-vector-generator')({
  head: () =>
    productPageHead({
      path: '/ai-vector-generator',
      title: m['svgai.inner.vector.title']({ brand: brandName }),
      description: m['svgai.inner.vector.description'](),
      breadcrumb: m['svgai.marketing.nav_vector'](),
      application: true,
      image: `${SITE_URL}/imgs/ai-vector-generator/social-card.png`,
      imageIsCard: true,
      faq: vectorFaq(),
    }),
  component: AiVectorGeneratorPage,
});
