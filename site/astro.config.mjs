import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import mermaid from 'astro-mermaid';

export default defineConfig({
  site: 'https://brionac626.github.io',
  base: '/bustabit-hub',
  trailingSlash: 'always',
  server: {
    port: 4173,
  },
  integrations: [
    mermaid({ autoTheme: true }),
    starlight({
      title: 'Bustabit Hub',
      defaultLocale: 'root',
      locales: {
        root: { label: '繁體中文', lang: 'zh-TW' },
      },
      favicon: '/favicon.svg',
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/brionac626/bustabit-hub',
        },
      ],
      customCss: ['./src/styles/dashboard.css'],
      sidebar: [
        { label: '進度儀表板', link: '/' },
        {
          label: '產品與架構文件',
          items: [
            { label: '01 產品規格', link: '/docs/01-product-spec/' },
            { label: '02 技術選型 ADR', link: '/docs/02-tech-stack-adr/' },
            { label: '03 MVP 架構', link: '/docs/03-architecture-mvp/' },
            { label: '04 Production 架構', link: '/docs/04-architecture-prod/' },
            { label: '05 MVP → Prod 遷移', link: '/docs/05-mvp-to-prod-guide/' },
            { label: '06 Milestones 與 DoD', link: '/docs/06-milestones/' },
          ],
        },
        {
          label: '跨倉共享契約',
          items: [
            { label: 'WebSocket 協議', link: '/specs/ws-protocol/' },
            { label: 'Mock 金流契約', link: '/specs/mock-payment-spec/' },
            {
              label: 'OpenAPI 3.1 (GitHub)',
              link: 'https://github.com/brionac626/bustabit-hub/blob/main/specs/api-openapi.yaml',
              attrs: { target: '_blank', rel: 'noopener noreferrer' },
            },
            {
              label: '黃金數學向量 JSON (GitHub)',
              link: 'https://github.com/brionac626/bustabit-hub/blob/main/specs/game-math-and-vectors.json',
              attrs: { target: '_blank', rel: 'noopener noreferrer' },
            },
          ],
        },
        {
          label: 'Production 快速建置',
          items: [
            { label: '快速建置指引', link: '/prod-quickstart/' },
            { label: 'Seeding Event SOP', link: '/prod-quickstart/seeding-event-sop/' },
          ],
        },
      ],
    }),
  ],
});
