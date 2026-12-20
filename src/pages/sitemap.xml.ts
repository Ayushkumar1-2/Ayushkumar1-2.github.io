import type { APIRoute } from 'astro';
import profile from '../data/profile.json';

export const GET: APIRoute = ({ site }) => {
  const paths = ['/', ...profile.projects.map((p) => `/projects/${p.slug}/`)];
  const urls = paths.map((u) => `  <url><loc>${new URL(u, site).href}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
};
