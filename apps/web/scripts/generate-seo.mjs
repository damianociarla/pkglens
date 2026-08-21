import { writeFile } from "node:fs/promises";

const siteUrl = new URL(process.env.VITE_PUBLIC_SITE_URL ?? "https://damianociarla.github.io/pkglens/");
const lastModified = new Date().toISOString().slice(0, 10);

await Promise.all([
  writeFile(new URL("../dist/robots.txt", import.meta.url), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}sitemap.xml\n`),
  writeFile(new URL("../dist/sitemap.xml", import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${siteUrl}</loc><lastmod>${lastModified}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>
</urlset>\n`),
]);
