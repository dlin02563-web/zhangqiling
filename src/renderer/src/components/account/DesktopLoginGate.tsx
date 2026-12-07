import { Button, Spin } from 'antd'
import type { ReactNode } from 'react'
import { useDesktopAccount } from '../../contexts/DesktopAccountProvider'
import { getProductName, t } from '../../i18n'
import brandIcon from '../../../../../assets/brand/png/ncurator-logo-128.png'

/**
 * Domestic builds require sign-in: until the desktop account is signed in,
 * the app shows this gate instead of the workbench. Non-domestic builds
 * report 'unsupported' and pass straight through.
 */
export function DesktopLoginGate({ children }: { children: ReactNode }) {
  const { snapshot, run } = useDesktopAccount()
  if (snapshot.status === 'signed_in' || snapshot.status === 'unsupported') return <>{children}</>

  let body: ReactNode
  if (snapshot.status === 'restoring') {
    body = (
      <div className="flex items-center gap-3 text-sm text-[var(--notion-text-soft)]">
        <Spin size="small" />
        <span>{t(($) => $.account.restore)}</span>
      </div>
    )
  } else if (snapshot.status === 'authorizing') {
    body = (
      <>
        <p className="text-sm text-[var(--notion-text-soft)]">{t(($) => $.account.wait)}</p>
        <div className="flex items-center gap-2">
          <Button type="primary" onClick={() => void run('begin')}>
            {t(($) => $.account.reopen)}
          </Button>
          <Button onClick={() => void run('cancel')}>{t(($) => $.account.cancel)}</Button>
        </div>
      </>
    )
  } else if (snapshot.status === 'unavailable' || snapshot.status === 'storage_unavailable') {
    body = (
      <>
        <p className="text-sm text-[var(--notion-text-soft)]">
          {snapshot.status === 'storage_unavailable' ? t(($) => $.account.storage) : t(($) => $.account.error)}
        </p>
        <div className="flex items-center gap-2">
          <Button type="primary" onClick={() => void run('restore')}>
            {t(($) => $.account.retry)}
          </Button>
          <Button onClick={() => void run('begin')}>{t(($) => $.account.login)}</Button>
        </div>
      </>
    )
  } else if (snapshot.status === 'logout_incomplete') {
    body = (
      <>
        <p className="text-sm text-[var(--notion-text-soft)]">{t(($) => $.account.logoutRetry)}</p>
        <Button type="primary" onClick={() => void run('logout')}>
          {t(($) => $.account.retry)}
        </Button>
      </>
    )
  } else {
    // signed_out, expired, restart_authorization
    body = (
      <>
        <p className="text-sm text-[var(--notion-text-soft)]">{t(($) => $.account.loginHint)}</p>
        <Button type="primary" size="large" onClick={() => void run('begin')}>
          {t(($) => $.account.login)}
        </Button>
      </>
    )
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-[var(--notion-canvas)] px-6">
      <img src={brandIcon} alt="" className="size-20 rounded-2xl" />
      <div className="text-xl font-semibold text-[var(--notion-text)]">{getProductName()}</div>
      <div className="text-base text-[var(--notion-text)]">{t(($) => $.account.loginRequired)}</div>
      {body}
    </div>
  )
}
