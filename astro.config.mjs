import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://ayushkumar1-2.github.io',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
