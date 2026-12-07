// Generated from `site` in astro.config.mjs so the sitemap URL can never drift
// out of sync with the real domain. Change the domain in one place only.
export function GET({ site }) {
  const body = [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${new URL('sitemap-index.xml', site).href}`,
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
