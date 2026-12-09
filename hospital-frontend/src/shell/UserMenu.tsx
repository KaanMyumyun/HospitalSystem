import { Button, Header, MenuTrigger, type Key } from 'react-aria-components'
import { useSignOut } from '../app/auth'
import { setSingleKeyShortcuts, useSingleKeyShortcuts } from '../app/preferences'
import { setTheme, useTheme, type Theme } from '../app/theme'
import { useCan } from '../data/can'
import type { Session } from '../data/session'
import { useI18n } from '../i18n/useI18n'
import { initialsOf } from '../lib/names'
import { Menu, MenuItem, MenuPopover, MenuSection } from '../ui/Menu'
import { Pictogram } from '../ui/Pictogram'
import { openShellDialog } from './dialogs'
import styles from './Shell.module.css'

const themes: Theme[] = ['system', 'light', 'dark']

export function UserMenu({ session }: { session: Session }) {
  const { t, fmt } = useI18n()
  const can = useCan()
  const theme = useTheme()
  const singleKeys = useSingleKeyShortcuts()
  const signOut = useSignOut()

  const onAction = (key: Key) => {
    if (key === 'shortcuts') openShellDialog('shortcuts')
    else if (key === 'password') openShellDialog('password')
    else if (key === 'sign-out') signOut()
  }

  return (
    <MenuTrigger>
      <Button className={styles.user} aria-label={t.shell.userMenu(session.displayName)}>
        <span className={styles.initials} data-initials={initialsOf(session.displayName)} aria-hidden="true" />
        <span className={styles.userName}>{session.displayName}</span>
        <Pictogram name="chevronDown" size={16} />
      </Button>
      <MenuPopover>
        <Menu aria-label={t.shell.userMenu(session.displayName)} onAction={onAction}>
          <MenuSection>
            <Header className={styles.menuIdentity}>
              <span className={styles.menuName}>{session.displayName}</span>
              <span className={styles.menuRole}>{t.roles[session.role]}</span>
              {session.endsAt && <span className={styles.menuUntil}>{t.shell.signedInUntil(fmt.time(session.endsAt))}</span>}
            </Header>
          </MenuSection>
          <MenuSection
            title={t.shell.theme}
            selectionMode="single"
            selectedKeys={[theme]}
            onSelectionChange={(keys) => {
              const [next] = [...keys]
              if (next === 'system' || next === 'light' || next === 'dark') setTheme(next)
            }}
          >
            {themes.map((option) => (
              <MenuItem key={option} id={option}>
                {t.shell.themes[option]}
              </MenuItem>
            ))}
          </MenuSection>
          <MenuSection
            title={t.shell.keyboard}
            selectionMode="multiple"
            selectedKeys={singleKeys ? ['single-keys'] : []}
            onSelectionChange={(keys) => setSingleKeyShortcuts(keys !== 'all' && keys.has('single-keys'))}
          >
            <MenuItem id="single-keys">{t.shell.singleKeys}</MenuItem>
          </MenuSection>
          <MenuSection>
            <MenuItem id="shortcuts" icon="keyboard" detail="?">
              {t.shell.shortcuts}
            </MenuItem>
            {can.changePassword ? (
              <MenuItem id="password" icon="key">
                {t.shell.changePassword}
              </MenuItem>
            ) : null}
            <MenuItem id="sign-out" icon="signOut">
              {t.shell.signOut}
            </MenuItem>
          </MenuSection>
        </Menu>
      </MenuPopover>
    </MenuTrigger>
  )
}
