import { useState } from 'react'
import { useI18n } from '../../i18n/useI18n'
import { Button } from '../../ui/Button'
import { SignLabel } from '../../ui/Signage'
import styles from './Admin.module.css'

export function PasswordReveal({ password, name }: { password: string; name: string }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password)
      setCopied('yes')
    } catch {
      setCopied('failed')
    }
  }
  return (
    <div className={styles.reveal}>
      <SignLabel>{t.staff.temporaryPassword}</SignLabel>
      <div className={styles.revealRow}>
        <output className={styles.password} aria-label={t.staff.temporaryPassword}>
          {password}
        </output>
        <Button size="sm" variant="secondary" icon={copied === 'yes' ? 'check' : 'document'} onPress={() => void copy()}>
          {copied === 'yes' ? t.staff.copied : t.staff.copy}
        </Button>
      </div>
      <p className={styles.revealNote} role={copied === 'failed' ? 'alert' : undefined}>
        {copied === 'failed' ? t.staff.copyFailed : t.staff.shownOnce(name)}
      </p>
    </div>
  )
}
