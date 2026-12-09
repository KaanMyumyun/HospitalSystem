import { useSyncExternalStore } from 'react'
import { bg } from './bg'
import { en, type Messages } from './en'
import { createFormatters, type Formatters } from './format'
import { getLanguage, localeOf, setLanguage, subscribeLanguage, type Language } from './language'

export type I18n = {
  lang: Language
  locale: string
  t: Messages
  fmt: Formatters
  setLanguage: (lang: Language) => void
}

const catalogs: Record<Language, Messages> = { en, bg }
const bundles = new Map<Language, I18n>()

function bundleOf(lang: Language): I18n {
  let bundle = bundles.get(lang)
  if (!bundle) {
    bundle = { lang, locale: localeOf[lang], t: catalogs[lang], fmt: createFormatters(localeOf[lang]), setLanguage }
    bundles.set(lang, bundle)
  }
  return bundle
}

export function getI18n() {
  return bundleOf(getLanguage())
}

export function useI18n() {
  return bundleOf(useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage))
}
