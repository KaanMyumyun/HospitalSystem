import { ToggleButton, ToggleButtonGroup } from 'react-aria-components'
import { languages, type Language } from '../i18n/language'
import { useI18n } from '../i18n/useI18n'
import styles from './Shell.module.css'

const short: Record<Language, string> = { en: 'EN', bg: 'БГ' }
const names: Record<Language, string> = { en: 'English', bg: 'Български' }

export function LanguageSwitch({ tone = 'band' }: { tone?: 'band' | 'page' }) {
  const { lang, setLanguage, t } = useI18n()
  return (
    <ToggleButtonGroup
      aria-label={t.shell.language}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[lang]}
      onSelectionChange={(keys) => {
        const [next] = [...keys]
        if (next === 'en' || next === 'bg') setLanguage(next)
      }}
      className={styles.language}
      data-tone={tone}
    >
      {languages.map((language) => (
        <ToggleButton key={language} id={language} className={styles.languageButton}>
          <span aria-hidden="true">{short[language]}</span>
          <span className="visually-hidden" lang={language}>
            {names[language]}
          </span>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
