import { useId } from 'react'
import type { ReactElement } from 'react'
import type { Lang } from '../i18n'
import { galleryExamples } from './galleryExamples'

const example = galleryExamples.find(work => work.id === 'template-organization-personnel-structure')

const COPY = {
  zh: {
    title: '欢迎使用数图工作台',
    description: '把业务数据做成易读的图表、看板和汇报页面。',
    overview: '工作台介绍',
    workflow: '从业务需求或模板开始，用 AI 生成草稿。进入画布后导入数据、调整布局，保存成可继续编辑的作品。',
    shortcuts: '常用功能',
  },
  en: {
    title: 'Welcome to Visual Workbench',
    description: 'Turn business data into clear charts, dashboards, and reports.',
    overview: 'About Visual Workbench',
    workflow: 'Start from a brief or a template and draft with AI. In the canvas, import data, refine the layout, and save an editable work.',
    shortcuts: 'Common actions',
  },
} as const

/** Landing page for the workbench with direct actions into existing gallery and canvas views. */
export function GalleryWelcome({ lang, theme, actions }: {
  lang: Lang
  theme: 'light' | 'dark'
  actions: readonly { label: string; description: string; open: () => void }[]
}): ReactElement {
  const title = useId()
  const copy = COPY[lang]
  return <section className="vw-gallery-welcome" aria-labelledby={title}>
    <div className="vw-gallery-welcome-hero">
      <div>
        <h1 id={title}>{copy.title}</h1>
        <p>{copy.description}</p>
      </div>
      {example && <img src={example.preview[theme]} alt={example.title[lang]} width={640} height={398} />}
    </div>
    <section className="vw-gallery-welcome-overview">
      <h2>{copy.overview}</h2>
      <p>{copy.workflow}</p>
    </section>
    <nav className="vw-gallery-welcome-links" aria-label={copy.shortcuts}>
      <h2>{copy.shortcuts}</h2>
      <ul>
        {actions.map(action => <li key={action.label}>
          <button type="button" aria-label={action.label} onClick={action.open}>
            <span><strong>{action.label}</strong><span>{action.description}</span></span>
            <span aria-hidden="true">›</span>
          </button>
        </li>)}
      </ul>
    </nav>
  </section>
}
