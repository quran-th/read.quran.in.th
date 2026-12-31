// https://nuxt.com/docs/api/configuration/nuxt-config
import { execSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"

// This build's id: an open page compares it with /api/version and offers the newer deploy
// (components/UpdateBar.vue). Installed apps resume from memory and never reload on their own.
const builtAt = Date.now()
const buildId = builtAt.toString(36)

// Shown in the settings modal so a reader (or we) can tell which build an installed app runs
const appVersion: string = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version
function commitHash(): string {
  try {
    return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim()
  }
  catch {
    return process.env.GITHUB_SHA?.slice(0, 7) ?? ""
  }
}

const missingFilesScript = readFileSync(new URL("./app/inline/missingFiles.js", import.meta.url), "utf8")
  .split("\n").map(line => line.trim()).filter(line => line && !line.startsWith("//")).join("\n")

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  hooks: {
    // Production Worker only: the dev server and the prerenderer have entries of their own
    'nitro:init'(nitro) {
      if (!nitro.options.dev) nitro.options.entry = fileURLToPath(new URL('./server/cloudflare-entry.ts', import.meta.url))
    },
  },

  experimental: {
    // app/plugins/missing-files.client.ts reloads instead, with a limit that cannot loop
    emitRouteChunkError: 'manual',
  },

  nitro: {
    preset: "cloudflare_module",

    cloudflare: {
      deployConfig: true,
      nodeCompat: true
    },

    // assets.quran.in.th only allows read.quran.in.th to load fonts cross-origin; locally, run with
    // NUXT_PUBLIC_ASSETS_BASE_URL=/__assets so QCF page fonts come through this same-origin proxy
    devProxy: {
      '/__assets': { target: 'https://assets.quran.in.th', changeOrigin: true },
    },
  },

  // Surah reader lives at /1…/114 (+ /N/{ayah}); enumerated so ISR never
  // covers /api, /page or static assets
  // Not in dev: the dev server would keep serving cached HTML from before an edit
  routeRules: process.env.NODE_ENV === 'development' ? {} : {
    // Crawlers enter here; cached so each visit doesn't hit the API for the surah list
    '/': { isr: 3600 },
    '/topics': { isr: 3600 },
    '/about': { isr: 3600 },
    ...Object.fromEntries(
      Array.from({ length: 114 }, (_, i) => i + 1).flatMap((id) => [
        [`/${id}`, { isr: 3600 }],
        [`/${id}/**`, { isr: 3600 }],
      ]),
    ),
  },

  modules: [
    "nitro-cloudflare-dev",
    "@nuxt/eslint",
    "@pinia/nuxt",
    "@nuxtjs/i18n",
    "@nuxt/fonts",
    '@nuxtjs/seo',
    '@vite-pwa/nuxt',
  ],

  pwa: {
    registerType: 'autoUpdate',
    // Keep using public/manifest.json (already linked from app.head); skip module-generated manifest.
    manifest: false,
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
      // Link-preview image for social crawlers only; not worth 700 KB in every install
      globIgnores: ['og-image.png'],
      navigateFallback: null,
      cleanupOutdatedCaches: true,
      skipWaiting: true,
      clientsClaim: true,
      // The reader's account and synced lists must always come from the network
      runtimeCaching: [
        { urlPattern: ({ url }) => url.pathname.startsWith('/api/account/'), handler: 'NetworkOnly' },
        { urlPattern: ({ url }) => url.pathname.startsWith('/internal/'), handler: 'NetworkOnly' },
        { urlPattern: ({ url }) => url.pathname === '/api/e', handler: 'NetworkOnly' },
      ],
    },
    client: {
      // Installed PWAs stay open for days; re-check for a new release hourly
      periodicSyncForUpdates: 3600,
    },
    devOptions: {
      enabled: true,
      type: 'module',
    },
  },

  site: {
    url: 'https://read.quran.in.th',
    name: 'อัลกุรอานแปลไทย',
    description: 'อัลกุรอานภาษาไทย - เรียนรู้อัลกุรอานภาษาไทย',
  },

  schemaOrg: {
    identity: {
      type: 'Organization',
      name: 'Open Thai Quran Project',
      sameAs: ['https://quran.in.th'],
    },
  },

  seo: {
    meta: {
      ogType: 'website',
      ogLocale: 'th_TH',
      twitterCard: 'summary_large_image',
    },
  },

  sitemap: {
    sources: ['/api/__sitemap__/urls'],
    // noindex or redirecting routes: listing them gets "Submitted URL marked noindex" in Search Console
    exclude: ['/internal/**', '/search', '/signed-in', '/library'],
  },

  ogImage: {
    enabled: false,
  },

  fonts: {
    provider: 'google',
    defaults: {
      subsets: ['thai', 'latin'],
    },
    families: [
      {
        name: 'IBM Plex Sans Thai',
        provider: 'google',
        weights: ['100', '200', '300', '400', '500', '600', '700'],
        global: true,
      },
      {
        name: 'Sarabun',
        provider: 'google',
        weights: ['100', '200', '300', '400', '500', '600', '700', '800'],
        styles: ['normal', 'italic'],
        global: true,
      },
    ],
  },

  runtimeConfig: {
    // Server-only: used as HTTP fallback when Cloudflare service binding is unavailable
    // (e.g. during Nuxt SSR internal sub-requests where cloudflare.env is not forwarded).
    // REQUIRED in production: set NUXT_QURAN_API_URL=https://api.quran.in.th in
    // Cloudflare Worker environment variables (Workers & Pages → Settings → Variables).
    quranApiUrl: 'http://localhost:8787',
    // Dev only: local quran-auth origin for /api/account (production uses the AUTH service binding)
    authApiUrl: 'http://127.0.0.1:8790',
    // Shared with quran-auth, which calls /internal/account-deleted when an account goes (NUXT_ACCOUNT_HOOK_SECRET).
    // Unset means the hook refuses every call
    accountHookSecret: '',
    // Cloudflare Turnstile secret for POST /api/recognize (find the verse by listening); set NUXT_TURNSTILE_SECRET_KEY as a Worker secret. Unset in dev falls back to the always-pass test secret
    turnstileSecretKey: '',
    // Hostnames a verse-finder token must have been minted on (comma-separated, NUXT_TURNSTILE_HOSTNAMES); never localhost in production
    turnstileHostnames: 'read.quran.in.th',
    // IndexNow ownership key, served at /{key}.txt. Unset means no key file (NUXT_INDEXNOW_KEY)
    indexnowKey: '',
    public: {
      // Override with NUXT_PUBLIC_ASSETS_BASE_URL env var in production
      assetsBaseUrl: 'https://assets.quran.in.th',
      // Ayah study sheet/panel; stays off until its content is approved (NUXT_PUBLIC_STUDY_MODE)
      studyMode: false,
      // quran-og worker that draws link-preview cards (og:image); override with NUXT_PUBLIC_OG_BASE_URL
      ogBaseUrl: 'https://og.quran.in.th',
      // One Turnstile widget for the report form (action "report", verified by quran-api) and the verse finder
      // (action "recognize", verified here). Both Workers hold its secret. Dev uses the always-pass test key
      turnstileSiteKey: process.env.NODE_ENV === 'development' ? '1x00000000000000000000AA' : '0x4AAAAAAGp9MkRiyfx7PJLh',
      // Thai translation audio in the player (beta); turn off with NUXT_PUBLIC_TRANSLATION_AUDIO=false
      translationAudio: true,
      // Find the verse by listening; turn off with NUXT_PUBLIC_VERSE_FINDER=false
      verseFinder: true,
      buildId,
      appVersion,
      commitHash: commitHash(),
      builtAt,
    },
  },

  i18n: {
    defaultLocale: 'th',
    locales: [
      {
        code: 'th',
        name: 'ไทย',
        file: 'th.json',
      },
    ],
    langDir: 'locales',
    strategy: 'no_prefix',
    vueI18n: './i18n/config.ts',
  },

  app: {
    head: {
      htmlAttrs: { lang: 'th' },
      titleTemplate: '%s',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
        { name: 'apple-mobile-web-app-title', content: 'อัลกุรอาน' },
      ],
      script: [{ innerHTML: missingFilesScript, tagPriority: 'critical' }],
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' },
        { rel: 'manifest', href: '/manifest.json' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },

  css: ['~/assets/css/main.css', '~/assets/css/fonts.css', '~/assets/css/mushaf-scales.css', '~/assets/css/surah-name-font.css', '~/assets/css/juz-name-font.css'],

  // Rendered video frames and agent state hold tens of thousands of files; watching them
  // exhausts file descriptors and every child-process spawn (esbuild) then fails with EBADF.
  // Build output and local wrangler state are rewritten constantly and never imported
  ignore: ["tools/**", "**/.omc/**", ".serena/**", ".wrangler/**"],

  vite: {
    plugins: [
      tailwindcss(),
      // The @font-face rules point at assets.quran.in.th, which refuses localhost; in dev they go through the
      // /__assets proxy above so the Hafs/IndoPak text fonts render as in production
      {
        name: 'dev-assets-font-proxy',
        apply: 'serve',
        enforce: 'pre',
        transform(code: string, id: string) {
          if (!id.split('?')[0]!.endsWith('.css') || !code.includes('https://assets.quran.in.th/')) return
          return { code: code.replaceAll('https://assets.quran.in.th/', '/__assets/'), map: null }
        },
      },
    ],
    server: {
      watch: {
        ignored: ["**/tools/**", "**/.omc/**", "**/.serena/**", "**/.output/**", "**/.wrangler/**", "**/.data/**"],
      },
    },
  },
})
