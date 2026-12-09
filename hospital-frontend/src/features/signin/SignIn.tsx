import { useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Form } from 'react-aria-components'
import { demoLogin, login, type LoginResult } from '../../api/client'
import { useDocumentTitle } from '../../app/documentTitle'
import { queryClient } from '../../app/queryClient'
import { homeOf, isSafeNext } from '../../app/roles'
import { refreshSession } from '../../data/session'
import { translateServerText } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { Button } from '../../ui/Button'
import { PasswordField } from '../../ui/PasswordField'
import { Pictogram } from '../../ui/Pictogram'
import { HMark } from '../../ui/Signage'
import { TextField } from '../../ui/TextField'
import { LanguageSwitch } from '../../shell/LanguageSwitch'
import { useElapsedSeconds, useServerStatus } from './serverStatus'
import styles from './SignIn.module.css'
import { useInvalidFocus } from '../../ui/useInvalidFocus'

type Pending = 'password' | 'DemoFrontDesk' | 'DemoAdmin' | null

const accountRows = [
  { key: 'desk', icon: 'calendar' },
  { key: 'doctor', icon: 'stethoscope' },
  { key: 'admin', icon: 'grid' },
] as const

export function SignIn() {
  const { t } = useI18n()
  useDocumentTitle(t.signIn.title)
  const search = useSearch({ from: '/sign-in' })
  const navigate = useNavigate()
  const server = useServerStatus()
  const waking = server.phase === 'waking' || server.phase === 'checking'
  const elapsed = useElapsedSeconds(server.since, server.phase === 'waking')
  const [name, setName] = useState('')
  const nameInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) nameInput.current?.focus({ preventScroll: true })
  }, [])
  const [formRef, focusInvalid] = useInvalidFocus<HTMLFormElement>()
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState<Pending>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; password?: string }>({})

  const finish = async (result: LoginResult) => {
    if (!result.isSuccess || !result.token || !result.role) {
      setError(translateServerText(result.error ?? t.signIn.failed))
      return
    }
    queryClient.clear()
    refreshSession()
    if (result.role === 'Pending') {
      await navigate({ to: '/no-access', replace: true })
      return
    }
    await navigate({ href: isSafeNext(search.next) ? search.next : homeOf(result.role), replace: true })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found: typeof fieldErrors = {}
    if (!name.trim()) found.name = t.signIn.nameRequired
    if (!password) found.password = t.signIn.passwordRequired
    setFieldErrors(found)
    setError(null)
    if (found.name || found.password) {
      focusInvalid()
      return
    }
    setPending('password')
    try {
      await finish(await login(name.trim(), password))
    } finally {
      setPending(null)
    }
  }

  const tryDemo = async (role: 'DemoFrontDesk' | 'DemoAdmin') => {
    setError(null)
    setPending(role)
    try {
      await finish(await demoLogin(role))
    } finally {
      setPending(null)
    }
  }

  const notice = search.reason === 'expired' ? t.signIn.expired : search.reason === 'signed-out' ? t.signIn.signedOut : null

  return (
    <div className={styles.screen}>
      <section className={styles.poster} aria-labelledby="sign-in-accounts">
        <div className={styles.posterTop}>
          <HMark size={56} />
          <div>
            <p className={styles.posterName}>{t.app.name}</p>
            <p className={styles.posterTagline}>{t.signIn.tagline}</p>
          </div>
        </div>
        <div className={styles.accounts}>
          <h2 id="sign-in-accounts" className={styles.accountsTitle}>
            {t.signIn.accounts.title}
          </h2>
          <ul className={styles.accountList}>
            {accountRows.map(({ key, icon }) => (
              <li key={key} className={styles.account}>
                <Pictogram name={icon} size={24} />
                <div>
                  <p className={styles.accountName}>{t.signIn.accounts[key].name}</p>
                  <p className={styles.accountText}>{t.signIn.accounts[key].text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className={styles.panel}>
        <div className={styles.panelTop}>
          <ServerPill phase={server.phase} elapsed={elapsed} />
          <LanguageSwitch tone="page" />
        </div>

        <div className={styles.formArea}>
          <h1 className={styles.title}>{t.signIn.title}</h1>
          <p className={styles.lead}>{t.signIn.lead}</p>

          {notice && (
            <p className={styles.notice} role="status">
              <Pictogram name="info" />
              {notice}
            </p>
          )}

          <Form ref={formRef} className={styles.form} onSubmit={submit} validationBehavior="aria">
            <TextField
              label={t.signIn.username}
              inputRef={nameInput}
              value={name}
              onChange={setName}
              autoComplete="username"
              errorMessage={fieldErrors.name}
              isRequired
              autoCapitalize="none"
              spellCheck={false}
            />
            <PasswordField
              label={t.signIn.password}
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              errorMessage={fieldErrors.password}
              isRequired
            />
            {error && (
              <p className={styles.error} role="alert">
                <Pictogram name="alert" />
                {error}
              </p>
            )}
            <Button type="submit" variant="primary" size="lg" stretch isPending={pending === 'password'} isDisabled={pending !== null && pending !== 'password'}>
              {pending === 'password' && waking ? t.signIn.waitingForServer : t.signIn.submit}
            </Button>
          </Form>

          <div className={styles.demo}>
            <div className={styles.demoHead}>
              <span className={styles.rule} aria-hidden="true" />
              <h2 className={styles.demoTitle}>{t.signIn.demoTitle}</h2>
              <span className={styles.rule} aria-hidden="true" />
            </div>
            <p className={styles.demoText}>{t.signIn.demoText}</p>
            <div className={styles.demoButtons}>
              <Button
                variant="secondary"
                icon="calendar"
                stretch
                onPress={() => void tryDemo('DemoFrontDesk')}
                isPending={pending === 'DemoFrontDesk'}
                isDisabled={pending !== null && pending !== 'DemoFrontDesk'}
              >
                {t.signIn.demoDesk}
              </Button>
              <Button
                variant="secondary"
                icon="grid"
                stretch
                onPress={() => void tryDemo('DemoAdmin')}
                isPending={pending === 'DemoAdmin'}
                isDisabled={pending !== null && pending !== 'DemoAdmin'}
              >
                {t.signIn.demoAdmin}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function ServerPill({ phase, elapsed }: { phase: 'checking' | 'ready' | 'waking' | 'unreachable'; elapsed: number }) {
  const { t } = useI18n()
  const text =
    phase === 'ready'
      ? t.signIn.serverReady
      : phase === 'unreachable'
        ? t.signIn.serverUnreachable
        : phase === 'waking'
          ? t.signIn.serverWaking(elapsed)
          : t.signIn.serverChecking
  return (
    <p className={styles.server} data-phase={phase} role="status" aria-live="polite">
      <span className={styles.serverDot} aria-hidden="true" />
      {text}
    </p>
  )
}
