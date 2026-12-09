import { Button, Dialog, DialogTrigger, Heading, Popover } from 'react-aria-components'
import { useNow } from '../app/now'
import { useI18n } from '../i18n/useI18n'
import { clinicTimeZone } from '../lib/clinicTime'
import { zoneCity } from '../lib/dates'
import { Pictogram } from '../ui/Pictogram'
import styles from './Shell.module.css'
import overlay from '../ui/Overlay.module.css'

const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone

export function ClinicClock() {
  const { t, fmt, locale } = useI18n()
  const now = useNow()
  const zone = clinicTimeZone()
  const differs = zone !== deviceZone
  const here = new Date(now).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const city = zoneCity(zone)
  const shown = [fmt.time(now), fmt.weekdayShort(now), differs ? city : null].filter(Boolean).join(' ')
  const label = differs ? t.shell.clockDiffers(shown, here) : t.shell.clock(shown)

  return (
    <DialogTrigger>
      <Button className={styles.clock} aria-label={label} data-differs={differs || undefined}>
        <span className={styles.clockTime}>{fmt.time(now)}</span>{' '}
        <span className={styles.clockDay}>{fmt.weekdayShort(now)}</span>
        {differs && ' '}
        {differs && (
          <span className={styles.zonePill}>
            <Pictogram name="globe" size={16} />
            <span className={styles.zoneCity}>{city}</span>
          </span>
        )}
      </Button>
      <Popover className={overlay.popover} placement="bottom end" offset={8}>
        <Dialog className={overlay.lockDialog}>
          <Heading slot="title" className={overlay.lockTitle}>
            <Pictogram name="clock" />
            {t.shell.clinicTimeTitle}
          </Heading>
          <p className={overlay.lockText}>{differs ? t.shell.clinicTimeDiffers(city, zone, here) : t.shell.clinicTimeSame(city)}</p>
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}
