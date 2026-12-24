import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { math } from './src/lib/math.mjs';

export default defineConfig({
  site: 'https://adityavenkatesh.com',
  trailingSlash: 'always',
  integrations: [mdx(), sitemap()],
  markdown: {
    processor: satteri({ features: { math: true }, hastPlugins: [math] }),
    shikiConfig: {
      // The plain GitHub themes are below 4.5:1 contrast on the code background.
      themes: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' },
      defaultColor: false,
    },
  },
  // Old WordPress URLs. Everything else from the old site goes to the 404 page.
  redirects: {
    '/2025/09/08/raycasting/': '/projects/fpga-raycaster/',
    '/2025/09/08/risc-processor/': '/projects/risc-processor/',
    '/2025/09/08/unix-os/': '/projects/riscv-unix/',
    '/2025/09/08/chatbot/': '/projects/rag-chatbot/',
    '/resume/': '/resume.pdf',
  },
});
