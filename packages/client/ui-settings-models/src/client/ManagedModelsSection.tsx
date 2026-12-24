/** Model-name preference for a deployment-managed gateway. */
import { useEffect, useState } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives/client'
import styles from './ModelsSection.module.css'

export const managedEn = {
  title: 'Models',
  managedNextTurn: 'The selected model applies to the next turn of the current conversation and to new conversations.',
  managedModelName: 'Model name',
  managedChoose: 'Select a model',
  managedNoModels: 'No models are currently available.',
  managedLoadError: 'Could not load available models.',
  managedSaveError: 'Could not save the model. Try again.',
  managedSaved: 'Model saved.',
  apply: 'Save',
  applying: 'Saving…',
  retry: 'Retry',
}

export const managedZh: Record<keyof typeof managedEn, string> = {
  title: '模型',
  managedNextTurn: '保存后，所选模型用于当前会话的下一轮及新会话。',
  managedModelName: '模型名称',
  managedChoose: '选择模型',
  managedNoModels: '当前没有可用模型。',
  managedLoadError: '无法加载可用模型。',
  managedSaveError: '模型保存失败，请重试。',
  managedSaved: '模型已保存。',
  apply: '保存',
  applying: '保存中…',
  retry: '重试',
}

interface ModelOptions {
  readonly model: string
  readonly options: readonly { readonly id: string; readonly name: string }[]
}

export interface ManagedModelsProps {
  readonly t: (key: keyof typeof managedEn) => string
  readonly load: () => Promise<ModelOptions>
  readonly save: (model: string) => Promise<void>
}

/** Render one picker using the names validated by the Host registry. */
export function ManagedModelsSection({ t, load, save }: ManagedModelsProps) {
  const [catalog, setCatalog] = useState<ModelOptions>()
  const [model, setModel] = useState('')
  const [status, setStatus] = useState<'loading' | 'ready' | 'saving' | 'saved' | 'load-error' | 'save-error'>('loading')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    void load().then((result) => {
      if (!active) return
      setCatalog(result)
      setModel(result.options.some(option => option.id === result.model) ? result.model : '')
      setStatus('ready')
    }, () => { if (active) setStatus('load-error') })
    return () => { active = false }
  }, [load, retry])

  async function apply(): Promise<void> {
    setStatus('saving')
    try {
      await save(model)
      setStatus('saved')
    } catch {
      setStatus('save-error')
    }
  }

  const options = catalog?.options ?? []
  return <section className={styles['section']}>
    <h2 className={styles['title']}>{t('title')}</h2>
    <p className={styles['intro']}>{t('managedNextTurn')}</p>
    {status === 'load-error' ? (
      <>
        <p role="alert" className={styles['notice']}>{t('managedLoadError')}</p>
        <Button onClick={() => { setStatus('loading'); setRetry(value => value + 1) }}>{t('retry')}</Button>
      </>
    ) : <div className={styles['rowCard']}>
      <label className={styles['field']}>
        <span className={styles['fieldLabel']}>{t('managedModelName')}</span>
        <select className={`${styles['input']} ${styles['selectInput']}`} value={model}
          disabled={options.length === 0 || status === 'saving'}
          onChange={event => { setModel(event.currentTarget.value); setStatus('ready') }}>
          {model === '' && <option value="" disabled>{t('managedChoose')}</option>}
          {options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>
      </label>
      {options.length === 0 && status === 'ready' && <p role="status" className={styles['notice']}>{t('managedNoModels')}</p>}
      {status === 'save-error' && <p role="alert" className={styles['notice']}>{t('managedSaveError')}</p>}
      {status === 'saved' && <p role="status" className={styles['savedNotice']}>{t('managedSaved')}</p>}
      <div>
        <Button disabled={model === '' || status === 'saving'} onClick={() => { void apply() }}>
          {status === 'saving' ? t('applying') : t('apply')}
        </Button>
      </div>
    </div>}
  </section>
}
