import { createFileRoute } from '@tanstack/react-router';

import { envConfigs } from '@/config';
import { brandName } from '@/config/brand';
import { m } from '@/paraglide/messages.js';
import { baseLocale } from '@/paraglide/runtime.js';
import { getLocalPosts, mergePosts } from '@/content/posts';

const STATIC_PAGES: { path: string; title: string; description: string }[] = [
  { path: '', title: 'Home', description: 'Landing page' },
  {
    path: '/text-to-svg',
    title: m['svgai.marketing.nav_text']({}, { locale: baseLocale }),
    description: m['svgai.inner.text.description'](
      { brand: brandName },
      { locale: baseLocale }
    ),
  },
  {
    path: '/image-to-svg',
    title: m['svgai.marketing.nav_image']({}, { locale: baseLocale }),
    description: m['svgai.inner.image.description']({}, { locale: baseLocale }),
  },
  {
    path: '/ai-vector-generator',
    title: m['svgai.marketing.nav_vector']({}, { locale: baseLocale }),
    description: m['svgai.inner.vector.description'](
      {},
      { locale: baseLocale }
    ),
  },
  {
    path: '/unlimited-svg',
    title: m['svgai.marketing.nav_unlimited']({}, { locale: baseLocale }),
    description: m['svgai.unlimited.description']({}, { locale: baseLocale }),
  },
  {
    path: '/make-a-vector-animation',
    title: m['svgai.marketing.nav_animate']({}, { locale: baseLocale }),
    description: m['svgai.animate.description']({}, { locale: baseLocale }),
  },
  { path: '/pricing', title: 'Pricing', description: 'Pricing plans' },
  {
    path: '/guides',
    title: m['guides.title']({}, { locale: baseLocale }),
    description: m['guides.description']({}, { locale: baseLocale }),
  },
  { path: '/blog', title: 'Blog', description: 'Blog posts and articles' },
];

export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: async () => {
        const { app_url, app_name, app_description } = envConfigs;

        let posts = getLocalPosts(baseLocale);
        try {
          const { listPublishedArticles } =
            await import('@/modules/posts/service');
          const rows = await listPublishedArticles().catch(() => []);
          const dbPosts = rows.map((row) => ({
            slug: row.slug,
            title: row.title || row.slug,
            description: row.description || '',
            createdAt: new Date(row.createdAt).toISOString(),
            source: 'db' as const,
          }));
          posts = mergePosts(dbPosts, posts);
        } catch {
          // Database unreachable — local posts still listed.
        }

        const lines: string[] = [
          `# ${app_name}`,
          '',
          `> ${app_description}`,
          '',
          '## Pages',
          '',
          ...STATIC_PAGES.map(
            (p) => `- [${p.title}](${app_url}${p.path}): ${p.description}`
          ),
        ];

        if (posts.length > 0) {
          lines.push('', '## Blog Posts', '');
          for (const post of posts) {
            lines.push(
              `- [${post.title}](${app_url}/blog/${post.slug}): ${post.description}`
            );
          }
        }

        lines.push('');

        return new Response(lines.join('\n'), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      },
    },
  },
});
