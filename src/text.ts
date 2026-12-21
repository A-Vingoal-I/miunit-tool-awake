import de from './locales/de.json' with { type: 'json' }
import en from './locales/en.json' with { type: 'json' }
import es from './locales/es.json' with { type: 'json' }
import fr from './locales/fr.json' with { type: 'json' }
import ja from './locales/ja.json' with { type: 'json' }
import ptBR from './locales/pt-BR.json' with { type: 'json' }
import zhHans from './locales/zh-Hans.json' with { type: 'json' }
import type { Mode, Status } from './shared.ts'

/** The name people see. It stays the same in every language. */
export const appName = 'Miunit Awake'

// The languages of the Miunit desktop app, in its order.
export const languages = {
  en: { name: 'English', text: en },
  'zh-Hans': { name: '简体中文', text: zhHans },
  fr: { name: 'Français', text: fr },
  ja: { name: '日本語', text: ja },
  es: { name: 'Español', text: es },
  'pt-BR': { name: 'Português (Brasil)', text: ptBR },
  de: { name: 'Deutsch', text: de },
} satisfies Record<string, { name: string; text: typeof en }>
export type Language = keyof typeof languages
export type Key = keyof typeof en

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && Object.hasOwn(languages, value)

/** The language for a system locale: zh-TW finds zh-Hans, pt-PT finds pt-BR, others English. */
export function matchLanguage(locale = ''): Language {
  const base = locale.toLowerCase().split(/[-_]/)[0]
  return (Object.keys(languages) as Language[]).find((id) => id.split('-')[0] === base) ?? 'en'
}

export type Translate = (key: Key, values?: Record<string, string>) => string
export const translator =
  (language: Language): Translate =>
  (key, values) =>
    languages[language].text[key].replace(/\{(\w+)\}/g, (_match, name: string) =>
      name === 'app' ? appName : (values?.[name] ?? ''),
    )

/** `tag` names the situation a mode is for, so people can choose without reading further. */
export const modeText = (t: Translate, mode: Mode) => ({
  name: t(`${mode}_name`),
  tag: t(`${mode}_tag`),
  description: t(`${mode}_description`),
})

export function statusText({ mode, active, agents, language }: Status) {
  const t = translator(language)
  if (mode === 'off') return t('status_off')
  if (mode === 'agent' && !agents.length) return t('status_waiting')
  const { name } = modeText(t, mode)
  if (!active) return t('status_refused', { name })
  if (mode !== 'agent') return t('status_active', { name })
  return t(agents.length > 1 ? 'status_workingMany' : 'status_working', {
    agents: new Intl.ListFormat(language).format(agents),
  })
}
