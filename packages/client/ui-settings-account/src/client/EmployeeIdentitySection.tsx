import { useEffect, useState, type FormEvent } from 'react'
import { Button, Input } from '@deepseek-ai/dsh-client-ui-primitives'
import css from './AccountSection.module.css'

type IdentityState = { status: 'signed-in' | 'offline'; name: string } | { status: 'signed-out' | 'unconfigured' | 'rejected' }
type SignInStatus = 'ok' | 'unavailable' | 'rejected' | 'unconfigured' | 'storage' | 'busy'

export interface EmployeeIdentityBridge {
  status(): Promise<IdentityState>
  signIn(value: string): Promise<SignInStatus>
}

export function EmployeeIdentitySection({ employeeIdentity, chinese }: { employeeIdentity: EmployeeIdentityBridge; chinese: boolean }) {
  const [state, setState] = useState<IdentityState>()
  const [key, setKey] = useState('')
  const [result, setResult] = useState<SignInStatus>()
  const [saving, setSaving] = useState(false)
  const text = (zh: string, en: string) => chinese ? zh : en
  const refresh = () => { void employeeIdentity.status().then(setState).catch(() => setResult('unavailable')) }
  useEffect(() => {
    let active = true
    void employeeIdentity.status().then(value => { if (active) setState(value) }).catch(() => { if (active) setResult('unavailable') })
    return () => { active = false }
  }, [employeeIdentity])
  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || !key.trim()) return
    setSaving(true)
    setResult(undefined)
    try {
      const reply = await employeeIdentity.signIn(key.trim())
      setResult(reply)
      if (reply === 'ok') { setKey(''); refresh() }
    } catch { setResult('unavailable') }
    finally { setSaving(false) }
  }
  const notices = {
    ok: text('员工登录已验证。', 'Employee sign-in verified.'),
    unavailable: text('暂时无法连接智询后台。可以继续使用工作区，网络恢复后再重试。', 'The enterprise server is unreachable. Continue working and retry when it is available.'),
    rejected: text('员工 Key 无法登录，请联系管理员核对绑定和成员状态。', 'This Key cannot sign in. Ask an administrator to check the binding and member status.'),
    unconfigured: text('未配置智询后台地址，请联系管理员。', 'Ask your administrator to configure the enterprise server address.'),
    storage: text('无法加密保存员工 Key。请检查系统凭据服务后重试。', 'The employee Key could not be stored securely. Check the system credential service and retry.'),
    busy: text('客户端正在处理其他任务。请等待任务结束后重试。', 'Wait until current tasks finish, then retry.'),
  }
  return <section className={css.section} aria-label={text('企业登录', 'Enterprise sign-in')}>
    <div className={css.balanceCard}>
      <h3 className={css.name}>{text('企业登录', 'Enterprise sign-in')}</h3>
      {state && 'name' in state && <p role="status">{state.name}{state.status === 'offline' ? text(' · 离线', ' · Offline') : ''}</p>}
      {state?.status === 'offline' && <p>{notices.unavailable}</p>}
      {state?.status === 'rejected' && <p>{notices.rejected}</p>}
      {state?.status === 'unconfigured' && <p>{notices.unconfigured}</p>}
      <form className={css.keyForm} onSubmit={event => { void signIn(event) }}>
        <label>{text('员工 Key', 'Employee Key')}
          <Input type="password" aria-label={text('员工 Key', 'Employee Key')} autoComplete="new-password" spellCheck={false}
            value={key} onChange={event => setKey(event.currentTarget.value)} disabled={saving} />
        </label>
        <div className={css.actions}>
          {state?.status === 'offline' && <Button type="button" variant="outline" onClick={refresh}>{text('重试连接', 'Retry connection')}</Button>}
          <Button type="submit" variant="primary" disabled={saving || !key.trim() || state?.status === 'unconfigured'}>
            {saving ? text('正在登录…', 'Signing in…') : text('用员工 Key 登录', 'Sign in with employee Key')}
          </Button>
        </div>
      </form>
      {result !== undefined && <p role={result === 'ok' ? 'status' : 'alert'}>{notices[result]}</p>}
    </div>
  </section>
}
