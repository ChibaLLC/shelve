import vue from '@vitejs/plugin-vue'
import { createResolver } from 'nuxt/kit'

const { resolve } = createResolver(import.meta.url)

const preset = process.env.NITRO_PRESET || ''
const isCloudflare = preset.startsWith('cloudflare')

export default defineNuxtConfig({
  extends: '../base',

  compatibilityDate: '2025-01-24',

  hub: {
    db: isCloudflare
      ? { dialect: 'sqlite', driver: 'd1' }
      : { dialect: 'sqlite', driver: 'libsql' },
  },

  ssr: false,

  routeRules: {
    // No page of the app may be shown inside another site's frame, and browsers must not guess a response's type.
    '/**': { headers: { 'Content-Security-Policy': "frame-ancestors 'none'", 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' } },
    // The CLI, docs and old bookmarks link to the page's previous path.
    '/user/tokens': { redirect: { to: '/user/api-keys', statusCode: 301 } },
  },

  nitro: {
    experimental: {
      openAPI: true,
    },
    rollupConfig: {
      plugins: [vue() as any],
    },
    imports: {
      dirs: ['./server/services'],
    },
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
    },
    ...(isCloudflare && {
      alias: {
        'botid/server': resolve('./server/stubs/botid-server.ts').replaceAll('\\', '/'),
        '@react-email/render': resolve('./server/stubs/react-email-render.ts').replaceAll('\\', '/'),
        '@primaldinn/unemail': resolve('./server/stubs/unemail-cloudflare.ts').replaceAll('\\', '/'),
      },
    }),
  },

  css: ['~/assets/css/index.css'],

  icon: {
    customCollections: [
      { prefix: 'custom', dir: './app/assets/icons' },
      { prefix: 'nucleo', dir: './app/assets/icons/nucleo' },
    ],
  },

  runtimeConfig: {
    public: {
      // Origin used in links sent outside the app (emails, CLI login). Required outside Vercel.
      appUrl: '',
      // Vercel BotID client challenge only exists on Vercel deployments, not Cloudflare Workers.
      botIdEnabled: !isCloudflare,
    },
    private: {
      // Audit log entries older than this many days are deleted; 0 keeps every entry.
      auditRetentionDays: 30,
      resendApiKey: '',
      resendWebhookSecret: '',
      encryptionKey: '',
      adminEmails: '',
      senderEmail: '',
      allowedOrigins: '',
      // Proxies in front of Shelve that append to X-Forwarded-For; 0 uses the connection's address. Vercel counts as 1.
      trustProxy: 0,
      github: {
        privateKey: '',
      },
    },
    email: {
      provider: '',
    },
    oauth: {
      google: {
        clientId: '',
        clientSecret: '',
      },
      github: {
        clientId: '',
        clientSecret: '',
      },
    },
  },

  $development: {
    runtimeConfig: {
      public: {
        github: {
          appName: 'shelve-local',
        },
      },
    },
  },

  $production: {
    hub: {
      cache: {
        tags: ['shelve-app'],
      },
    },
    runtimeConfig: {
      public: {
        github: {
          appName: 'shelve-cloud',
        },
      },
    },
  },

  image: {
    format: ['webp', 'jpeg', 'jpg', 'png', 'svg'],
  },

  modules: isCloudflare ? ['@nuxt/ui', '@nuxthub/core'] : ['@nuxt/ui', '@nuxthub/core', 'botid/nuxt'],

  $test: {
    modules: ['@nuxthub/core'],
    hub: {
      db: {
        dialect: 'sqlite',
        driver: 'libsql',
      },
    },
    serverHandlers: [{ route: '/api/_test/seed', method: 'post', handler: resolve('./test/e2e/server/seed.post.ts') }],
    nitro: {
      plugins: [resolve('./test/e2e/server/test-migrations.ts')],
    },
  },
})
