/** Employee-owned choices; the directory remains the sole source of identity. */
import { useEffect, useId, useRef, useState } from 'react'
import type { PersonalBridge, PersonalDraft, PersonalRule, PersonalSnapshot, PersonalStyle } from '../types.ts'
import css from './PersonalSection.module.css'

const styles: [PersonalStyle, string][] = [
  ['balanced', '默认均衡'], ['concise', '简洁直接'], ['professional', '专业严谨'],
  ['friendly', '亲切自然'], ['analytical', '深度分析'], ['critical', '批判思考'],
]
const rules: [PersonalRule, string][] = [
  ['conclusion', '先给结论'], ['sources', '注明数据来源'], ['formula', '列出公式'],
  ['table', '表格对比'], ['risks', '提示风险'], ['recommend', '比较并推荐方案'],
  ['clarify', '需求不明时先询问'], ['steps', '列出操作步骤'], ['review', '交付前复核'],
]
const syncStatus = {
  preview: '临时预览', synced: '', offline: '离线', pending: '待同步', conflict: '同步冲突', unsupported: '未启用同步',
}
const defaults: PersonalDraft = { style: 'balanced', rules: [], supplement: '' }
function draftOf({ style, rules, supplement }: PersonalDraft) { return { style, rules, supplement } }

export function PersonalSection({ personal }: { personal: PersonalBridge }) {
  const [snapshot, setSnapshot] = useState<PersonalSnapshot>()
  const [draft, setDraft] = useState<PersonalDraft>(defaults)
  const [reload, setReload] = useState(0)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const generation = useRef(0)
  const id = useId()
  useEffect(() => {
    const load = () => {
      const request = ++generation.current
      setSnapshot(undefined)
      setDraft(defaults)
      setFailed(false)
      setSaved(false)
      setSaving(false)
      setConfirm(false)
      void personal.read().then(result => {
        if (request !== generation.current) return
        setSnapshot(result)
        setDraft(draftOf(result))
      }, () => { if (request === generation.current) setFailed(true) })
    }
    const unsubscribe = personal.onIdentityChange(load)
    load()
    return () => { generation.current++; unsubscribe() }
  }, [personal, reload])

  function update(next: Partial<PersonalDraft>) {
    setDraft(current => ({ ...current, ...next }))
    setSaved(false)
    setFailed(false)
    setConfirm(false)
  }
  async function save(next: PersonalDraft, resolve?: 'remote' | 'local') {
    if (!snapshot || saving) return
    const request = generation.current
    setSaving(true)
    setFailed(false)
    setConfirm(false)
    setSaved(false)
    try {
      const result = await personal.save({ version: snapshot.version, ...next, ...(resolve ? { resolve } : {}) })
      if (request !== generation.current) return
      setSnapshot(result)
      setDraft(draftOf(result))
      setSaved(result.sync !== 'conflict')
    } catch {
      if (request === generation.current) setFailed(true)
    } finally {
      if (request === generation.current) setSaving(false)
    }
  }
  const retry = <button type="button" disabled={saving} onClick={() => setReload(value => value + 1)}>重新加载</button>
  if (!snapshot) return <div className={css.page} role="status">
    {failed ? <>读取失败{retry}</> : '正在读取个人设置'}
  </div>
  const dirty = snapshot.style !== draft.style || snapshot.supplement !== draft.supplement
    || draft.rules.length !== snapshot.rules.length || draft.rules.some(rule => !snapshot.rules.includes(rule))
  const conflict = snapshot.sync === 'conflict'
  const withLocal = [draft.supplement, snapshot.localSupplement].filter(Boolean).join('\n')
  return <div className={css.page}>
    <div className={css.heading}>
      <h2>我的智询</h2>
      {syncStatus[snapshot.sync] && <span role="status">{syncStatus[snapshot.sync]}
        {!dirty && ['offline', 'pending', 'unsupported'].includes(snapshot.sync) && retry}
      </span>}
    </div>
    <fieldset disabled={saving || conflict}>
      <legend>交流风格</legend>
      <div className={css.grid}>
        {styles.map(([value, label]) => <label key={value} className={css.style}>
          <input type="radio" name={id + '-style'} checked={draft.style === value} onChange={() => update({ style: value })} />
          {label}
        </label>)}
      </div>
    </fieldset>
    <fieldset disabled={saving || conflict}>
      <legend>工作规范</legend>
      <div className={css.checks}>
        {rules.map(([key, label]) => <label key={key}>
          <input type="checkbox" checked={draft.rules.includes(key)}
            onChange={event => update({ rules: event.currentTarget.checked ? [...draft.rules, key] : draft.rules.filter(id => id !== key) })} />
          {label}
        </label>)}
      </div>
    </fieldset>
    <div className={css.heading}>
      <label htmlFor={id}>自定义补充</label>
      {snapshot.sync !== 'preview' && <span className={css.visibility}>管理员可见</span>}
      <span>{draft.supplement.length} / 3600</span>
    </div>
    {snapshot.localSupplement && <details>
      <summary>旧版本机补充</summary>
      <pre>{snapshot.localSupplement}</pre>
      <button type="button" disabled={saving || conflict || withLocal.length > 3600 || draft.supplement.includes(snapshot.localSupplement)}
        onClick={() => update({ supplement: withLocal })}>{draft.supplement ? '追加到补充' : '填入补充'}</button>
    </details>}
    {snapshot.legacy && <details><summary>旧版偏好</summary>
      <pre>{snapshot.legacy}</pre>
    </details>}
    <textarea id={id} rows={4} maxLength={3600} spellCheck={false} value={draft.supplement} disabled={saving || conflict}
      onChange={event => update({ supplement: event.currentTarget.value })} />
    {conflict && snapshot.remote && <div className={css.comparison}>
      <strong>服务端设置</strong>
      <div>{[
        styles.find(([value]) => value === snapshot.remote?.style)?.[1],
        ...rules.filter(([key]) => snapshot.remote?.rules.includes(key)).map(([, label]) => label),
      ].join(' · ')}</div>
      <pre>{snapshot.remote.supplement || '无自定义补充'}</pre>
    </div>}
    {failed && <p role="alert">保存失败。重新加载会丢弃修改。{retry}</p>}
    <div className={css.actions}>
      {conflict ? <>
        <button type="button" disabled={saving} onClick={() => void save(draft, 'remote')}>采用服务端设置</button>
        <button type="button" disabled={saving} className={css.primary} onClick={() => void save(draft, 'local')}>保留本机设置</button>
      </> : confirm ? <>
        <span>{snapshot.sync === 'preview' ? '恢复默认设置？' : '清空账号补充并恢复默认设置？'}</span>
        <button type="button" onClick={() => setConfirm(false)}>取消</button>
        <button type="button" className={css.primary} onClick={() => void save(defaults)}>确认恢复</button>
      </> : <>
        <button type="button" disabled={saving} onClick={() => setConfirm(true)}>恢复默认</button>
        <span role="status">{saved ? '已保存' : dirty ? '未保存' : ''}</span>
        {dirty && <button type="button" disabled={saving} onClick={() => update(draftOf(snapshot))}>撤销修改</button>}
        <button type="button" className={css.primary} disabled={saving || (!dirty && !snapshot.legacy)}
          onClick={() => void save(draft)}>{saving ? '保存中' : '保存设置'}</button>
      </>}
    </div>
  </div>
}
