import { useRouterState } from '@tanstack/react-router'
import { useState, type RefObject } from 'react'
import { Link } from 'react-aria-components'
import { hasSearch, homeOf, navItemsOf } from '../app/roles'
import type { Session } from '../data/session'
import { useI18n } from '../i18n/useI18n'
import { IconButton } from '../ui/Button'
import { Pictogram } from '../ui/Pictogram'
import { HMark } from '../ui/Signage'
import { ClinicClock } from './ClinicClock'
import { GlobalSearch } from './GlobalSearch'
import { LanguageSwitch } from './LanguageSwitch'
import { UserMenu } from './UserMenu'
import styles from './Shell.module.css'

function isCurrent(pathname: string, to: string) {
  if (to === '/admin') return pathname === '/admin'
  return pathname === to || pathname.startsWith(`${to}/`)
}

export function SignBand({ session, searchInput }: { session: Session; searchInput: RefObject<HTMLInputElement | null> }) {
  const { t } = useI18n()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const items = navItemsOf(session.role)
  const [searchOpen, setSearchOpen] = useState(false)
  const searchable = hasSearch(session.role)

  return (
    <header className={styles.band} data-search-open={searchOpen || undefined} data-crowded={items.length > 3 || undefined}>
      <Link href={{ to: homeOf(session.role) }} className={styles.brand}>
        <HMark size={36} />
        <span className={styles.brandText}>
          <span className={styles.brandName}>{t.app.name}</span>
          <span className={styles.brandRole}>{t.roles[session.role]}</span>
          <span className="visually-hidden">, {t.shell.home}</span>
        </span>
      </Link>
      <nav aria-label={t.nav.main} className={styles.nav}>
        <ul className={styles.navList}>
          {items.map((item) => {
            const current = isCurrent(pathname, item.to)
            return (
              <li key={item.key}>
                <Link href={{ to: item.to }} className={styles.navLink} aria-current={current ? 'page' : undefined}>
                  <Pictogram name={item.icon} size={20} />
                  <span className={styles.navLabel}>{t.nav[item.key]}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
      {searchable ? (
        <div className={styles.searchSlot}>
          <GlobalSearch session={session} inputRef={searchInput} onDone={() => setSearchOpen(false)} />
        </div>
      ) : (
        <div className={styles.searchSlot} />
      )}
      <div className={styles.tools}>
        {searchable && (
          <IconButton
            icon={searchOpen ? 'close' : 'search'}
            label={searchOpen ? t.shell.closeSearch : t.shell.openSearch}
            variant="onBand"
            className={styles.searchToggle}
            onPress={() => {
              setSearchOpen((open) => !open)
              window.setTimeout(() => searchInput.current?.focus(), 0)
            }}
          />
        )}
        <ClinicClock />
        <LanguageSwitch tone="band" />
        <UserMenu session={session} />
      </div>
    </header>
  )
}
