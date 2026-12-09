import { useEffect, useRef, type ReactNode } from 'react'
import { useI18n } from '../i18n/useI18n'
import { Button } from './Button'
import { Pictogram } from './Pictogram'
import styles from './StepList.module.css'

export type Step = {
  id: string
  title: string
  summary?: ReactNode
  state: 'done' | 'current' | 'upcoming'
  content?: ReactNode
  onChange?: () => void
  changeLabel?: string
}

export function StepList({ steps, label }: { steps: Step[]; label: string }) {
  const { t } = useI18n()
  const list = useRef<HTMLOListElement>(null)
  const currentId = steps.find((step) => step.state === 'current')?.id
  const shown = useRef(currentId)
  useEffect(() => {
    if (shown.current === currentId) return
    shown.current = currentId
    const active = document.activeElement
    if (active && active !== document.body) return
    list.current?.querySelector<HTMLElement>('[aria-current="step"] h3')?.focus({ preventScroll: true })
  }, [currentId])
  return (
    <ol ref={list} className={styles.steps} aria-label={label}>
      {steps.map((step, index) => (
        <li key={step.id} className={styles.step} data-state={step.state} aria-current={step.state === 'current' ? 'step' : undefined}>
          <div className={styles.head}>
            <span className={styles.number} aria-hidden="true">
              {step.state === 'done' ? <Pictogram name="check" size={16} /> : index + 1}
            </span>
            <div className={styles.headText}>
              <h3 className={styles.title} tabIndex={step.state === 'current' ? -1 : undefined}>
                {step.title}
              </h3>
              {step.state === 'done' && step.summary && <div className={styles.summary}>{step.summary}</div>}
            </div>
            {step.state === 'done' && step.onChange && (
              <Button size="sm" variant="tertiary" onPress={step.onChange} aria-label={step.changeLabel ?? `${t.common.change}: ${step.title}`}>
                {t.common.change}
              </Button>
            )}
          </div>
          {step.state === 'current' && step.content && <div className={styles.body}>{step.content}</div>}
        </li>
      ))}
    </ol>
  )
}
