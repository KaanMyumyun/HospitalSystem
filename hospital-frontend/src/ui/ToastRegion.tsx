import { Button, Text, UNSTABLE_Toast as Toast, UNSTABLE_ToastContent as ToastContentArea, UNSTABLE_ToastRegion as AriaToastRegion } from 'react-aria-components'
import { useI18n } from '../i18n/useI18n'
import { cx } from './cx'
import type { IconName } from './icons'
import { Pictogram } from './Pictogram'
import { toastQueue, type ToastTone } from './toastQueue'
import styles from './Toast.module.css'

const icons: Record<ToastTone, IconName> = { success: 'check', info: 'info', warning: 'alert', error: 'alert' }

export function ToastRegion() {
  const { t } = useI18n()
  return (
    <AriaToastRegion queue={toastQueue} className={styles.region} aria-label={t.common.notifications}>
      {({ toast }) => (
        <Toast toast={toast} className={cx('toast', styles.toast)} data-tone={toast.content.tone}>
          <span className={styles.icon}>
            <Pictogram name={icons[toast.content.tone]} />
          </span>
          <ToastContentArea className={styles.content}>
            <Text slot="title" className={styles.title}>
              {toast.content.title}
            </Text>
            {toast.content.description && (
              <Text slot="description" className={styles.description}>
                {toast.content.description}
              </Text>
            )}
          </ToastContentArea>
          {toast.content.action && (
            <Button
              className={styles.action}
              onPress={() => {
                toast.content.action?.onAction()
                toastQueue.close(toast.key)
              }}
            >
              {toast.content.action.label}
            </Button>
          )}
          <Button slot="close" className={styles.close} aria-label={t.common.dismiss}>
            <Pictogram name="close" size={16} />
          </Button>
        </Toast>
      )}
    </AriaToastRegion>
  )
}
