import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// `site` must be the final public URL: Astro uses it to build the absolute
// URLs in OG tags, canonical links and sitemap. Update this once the custom
// domain is live, otherwise WhatsApp/Google see pages.dev URLs.
export default defineConfig({
  site: 'https://ahmedabadreads.pages.dev',
  trailingSlash: 'ignore',
  integrations: [sitemap()],
});
