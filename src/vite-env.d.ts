/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string
  readonly VITE_BILLING?: string
  readonly VITE_RACE_WEATHER?: string
  readonly VITE_CHECKIN_SHARE?: string
  readonly VITE_AI_PHRASE?: string
  readonly VITE_TRAINING_PLAN?: string
  readonly VITE_PLAN_ASSIGN?: string
  readonly VITE_PLAN_ADVICE?: string
  readonly VITE_FOUNDER_OFFER?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Wird von Vite über `define` gesetzt; siehe vite.config.ts. */
declare const __APP_VERSION__: string
