/** Personal Markdown documents exposed only by the employee desktop bridge. */
import { useEffect, useId, useRef, useState } from 'react'
import type { PersonalBridge, PersonalSnapshot } from '../types.ts'
import css from './PersonalSection.module.css'

const documents = [
  {
    key: 'soul', file: 'SOUL.md', title: '人格偏好', limit: 1200,
    description: '你希望智询怎么称呼你、怎样跟你交流？',
    example: '例如：叫我小林，回答先给结论。发现我的想法有问题时，请直接指出来。',
    suggestions: ['先说结论', '用通俗的语言解释', '主动指出盲点'],
  },
  {
    key: 'agents', file: 'AGENTS.md', title: '工作规范', limit: 2400,
    description: '你希望智询按哪些习惯做事？',
    example: '例如：分析数据时列出算式和来源。起草汇报时，正文和给我的建议分开写。',
    suggestions: ['注明数据来源', '给出推荐方案和理由', '交付前核对结果'],
  },
] as const
type Field = typeof documents[number]['key']

/** Keep both drafts independent when one document is saved or discarded. */
export function PersonalSection({ personal }: { personal: PersonalBridge }) {
  const [snapshot, setSnapshot] = useState<PersonalSnapshot>()
  const [drafts, setDrafts] = useState({ soul: '', agents: '' })
  const [reload, setReload] = useState(0)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState<Field>()
  const [saved, setSaved] = useState<Field>()
  const [confirm, setConfirm] = useState<Field>()
  const [error, setError] = useState<Field>()
  const generation = useRef(0)
  const id = useId()
  useEffect(() => {
    const load = () => {
      const request = ++generation.current
      setSnapshot(undefined)
      setDrafts({ soul: '', agents: '' })
      setFailed(false)
      setError(undefined)
      setSaved(undefined)
      setSaving(undefined)
      setConfirm(undefined)
      void personal.read().then(result => {
        if (request !== generation.current) return
        setSnapshot(result)
        setDrafts({ soul: result.soul, agents: result.agents })
      }, () => { if (request === generation.current) setFailed(true) })
    }
    const unsubscribe = personal.onIdentityChange(load)
    load()
    return () => { generation.current++; unsubscribe() }
  }, [personal, reload])

  function update(field: Field, text: string) {
    setDrafts(current => ({ ...current, [field]: text }))
    setConfirm(undefined)
    setSaved(undefined)
    setError(undefined)
  }
  async function save(doc: typeof documents[number], text: string) {
    if (!snapshot || saving) return
    const request = generation.current
    setSaving(doc.key)
    setConfirm(undefined)
    setSaved(undefined)
    setError(undefined)
    try {
      const next = await personal.save({ version: snapshot.version, file: doc.file, text })
      if (request !== generation.current) return
      setSnapshot(next)
      setDrafts(current => ({ ...current, [doc.key]: next[doc.key] }))
      setSaved(doc.key)
    } catch {
      if (request === generation.current) setError(doc.key)
    } finally {
      if (request === generation.current) setSaving(undefined)
    }
  }
  const retry = <button type="button" onClick={() => setReload(value => value + 1)}>重新加载</button>
  if (!snapshot) return <div className={css.page} role="status">
    {failed ? <>暂时无法读取个人设置，请检查登录状态。{retry}</> : '正在读取个人设置'}
  </div>
  return <div className={css.page}>
    <h2>我的智询</h2>
    <p>{snapshot.temporary ? '预览模式下退出即清除临时设置。' : '设置仅保存在本机，适用于普通对话。'}
      已使用的偏好会发送给模型并随对话保留，请勿填写敏感信息。</p>
    {documents.map(doc => {
      const field = doc.key
      const draft = drafts[field]
      const dirty = draft.trim() !== snapshot[field]
      return <section key={field}>
        <div className={css.heading}>
          <label htmlFor={id + field}>{doc.title}</label>
          <span>{doc.file}</span>
        </div>
        <p id={id + field + '-description'}>{doc.description}</p>
        <textarea id={id + field} value={draft} rows={3} maxLength={doc.limit}
          aria-describedby={id + field + '-description'} disabled={saving === field}
          spellCheck={false} placeholder={doc.example}
          onChange={event => update(field, event.currentTarget.value)} />
        <div className={css.examples}>
          {doc.suggestions.map(item => <button type="button" key={item}
            disabled={saving === field || draft.includes(item) || draft.length + item.length + 2 > doc.limit}
            onClick={() => update(field, (draft.trim() ? draft.trim() + '\n' : '') + item + '。')}>{item}</button>)}
          <span>{draft.length} / {doc.limit}</span>
        </div>
        <div className={css.actions}>
          {confirm === field ? <>
            <span>清除{doc.title}？历史消息会保留。</span>
            <button type="button" onClick={() => setConfirm(undefined)}>取消</button>
            <button type="button" className={css.primary} onClick={() => void save(doc, '')}>确认清除</button>
          </> : <>
            {snapshot[field] && <button type="button" disabled={!!saving} aria-label={'清除' + doc.title}
              onClick={() => setConfirm(field)}>清除</button>}
            <span role="status">{saved === field ? '已保存，下次提问生效' : dirty ? '未保存' : ''}</span>
            {dirty && <button type="button" disabled={!!saving} aria-label={'撤销' + doc.title + '修改'}
              onClick={() => update(field, snapshot[field])}>撤销</button>}
            <button type="button" disabled={!dirty || !!saving} className={css.primary} aria-label={'保存' + doc.title}
              onClick={() => draft.trim() ? void save(doc, draft) : setConfirm(field)}>
              {saving === field ? '保存中' : '保存'}
            </button>
          </>}
        </div>
        {error === field && <p role="alert">保存失败，请重试。若设置已变更，重新加载会放弃两项未保存的修改。{retry}</p>}
      </section>
    })}
    <p>当次要求优先。工作规范不会改变项目文件、工具权限或必要的确认步骤。</p>
  </div>
}
