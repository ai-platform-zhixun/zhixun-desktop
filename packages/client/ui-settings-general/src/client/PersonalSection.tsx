/** Employee-owned choices; the directory remains the sole source of identity. */
import { useEffect, useId, useRef, useState } from 'react'
import type { PersonalBridge, PersonalDraft, PersonalRule, PersonalSnapshot, PersonalStyle } from '../types.ts'
import css from './PersonalSection.module.css'

const styles: [PersonalStyle, string, string][] = [
  ['balanced', '默认均衡', '根据问题调整详略'], ['concise', '简洁直接', '直说重点，减少铺垫'],
  ['professional', '专业严谨', '用词准确，区分事实与判断'], ['friendly', '亲切自然', '用通俗语言解释'],
  ['analytical', '深度分析', '从多个角度解释原因'], ['critical', '批判思考', '质疑假设，指出盲点'],
]
const rules: [PersonalRule, string][] = [
  ['conclusion', '先给结论，再展开说明'], ['sources', '重要数据注明来源'], ['formula', '涉及计算时列出公式'],
  ['table', '优先使用表格对比'], ['risks', '主动指出潜在风险'], ['recommend', '提供多个方案并推荐'],
  ['clarify', '需求不明确时先询问'], ['steps', '提供可执行的操作步骤'], ['review', '交付前主动复核结果'],
]
const syncMessage = {
  preview: '临时预览，退出后清除。登录后可同步预设。',
  synced: '交流风格和工作规范已同步至当前账号。',
  offline: '暂时离线，正在使用本机设置。',
  pending: '已保存在本机，重新联网后同步预设。',
  conflict: '其他设备也修改了预设。请选择要保留的版本，自定义补充仅保存在本机。',
  unsupported: '当前服务端尚未启用偏好同步，设置仅保存在本机。',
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
    {failed ? <>无法读取个人设置，请检查登录状态。{retry}</> : '正在读取个人设置'}
  </div>
  const dirty = snapshot.style !== draft.style || snapshot.supplement !== draft.supplement
    || draft.rules.length !== snapshot.rules.length || draft.rules.some(rule => !snapshot.rules.includes(rule))
  const person = snapshot.identity
  const conflict = snapshot.sync === 'conflict'
  return <div className={css.page}>
    <h2>我的智询</h2>
    {person && <section className={css.identity} aria-label="企业身份">
      <div className={css.heading}><strong>{person.name}</strong><span>由企业统一维护</span></div>
      <p>{[person.company, person.department, person.title, person.category].filter(Boolean).join(' · ')}</p>
      <div>{person.salutation ? '智询将称呼你为「' + person.salutation + '」' : '企业未设置称呼，智询将自然交流。'}</div>
    </section>}
    <p role="status">{syncMessage[snapshot.sync]}{!dirty && ['offline', 'pending', 'unsupported'].includes(snapshot.sync) && retry}</p>
    <fieldset disabled={saving || conflict}>
      <legend>交流风格</legend>
      <div className={css.grid}>
        {styles.map(([value, label, help]) => <label key={value} className={css.style}>
          <input type="radio" name={id + '-style'} checked={draft.style === value} onChange={() => update({ style: value })} />
          <div>{label}<small>{help}</small></div>
        </label>)}
      </div>
    </fieldset>
    <fieldset disabled={saving || conflict}>
      <legend>工作规范 <span>可多选</span></legend>
      <div className={css.checks}>
        {rules.map(([key, label]) => <label key={key}>
          <input type="checkbox" checked={draft.rules.includes(key)}
            onChange={event => update({ rules: event.currentTarget.checked ? [...draft.rules, key] : draft.rules.filter(id => id !== key) })} />
          {label}
        </label>)}
      </div>
    </fieldset>
    <div className={css.heading}><label htmlFor={id}>自定义补充</label><span>仅本机 · {draft.supplement.length} / 3600</span></div>
    {snapshot.legacy && <details><summary>查看旧版偏好，确认后再使用</summary>
      <p>旧内容尚未启用。请将需要的部分复制到下方，称呼以企业设置为准。保存或恢复默认后收起旧版记录。</p>
      <pre>{snapshot.legacy}</pre>
    </details>}
    <textarea id={id} rows={2} maxLength={3600} spellCheck={false} value={draft.supplement} disabled={saving}
      placeholder="例如，起草汇报时把正文和修改建议分开。" onChange={event => update({ supplement: event.currentTarget.value })} />
    <p>适用于普通对话。生效的偏好会发送给模型并随对话保留，请勿填写敏感信息。</p>
    {failed && <p role="alert">未能确认保存结果。重新加载会放弃未保存的修改。{retry}</p>}
    <div className={css.actions}>
      {conflict ? <>
        <button type="button" disabled={saving} onClick={() => void save(draft, 'remote')}>采用服务端设置</button>
        <button type="button" disabled={saving} className={css.primary} onClick={() => void save(draft, 'local')}>保留本机设置</button>
      </> : confirm ? <>
        <span>清空个人补充并恢复默认预设？企业身份保持不变。</span>
        <button type="button" onClick={() => setConfirm(false)}>取消</button>
        <button type="button" className={css.primary} onClick={() => void save(defaults)}>确认恢复</button>
      </> : <>
        <button type="button" disabled={saving} onClick={() => setConfirm(true)}>恢复默认</button>
        <span role="status">{saved ? '已保存，下次提问生效' : dirty ? '未保存' : ''}</span>
        {dirty && <button type="button" disabled={saving} onClick={() => update(draftOf(snapshot))}>撤销修改</button>}
        <button type="button" className={css.primary} disabled={saving || (!dirty && !snapshot.legacy)}
          onClick={() => void save(draft)}>{saving ? '保存中' : '保存设置'}</button>
      </>}
    </div>
  </div>
}
