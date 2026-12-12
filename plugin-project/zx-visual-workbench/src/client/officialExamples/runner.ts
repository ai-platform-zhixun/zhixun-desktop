import type { EChartsType, EChartsOption } from 'echarts'
import { chartTheme } from '../components/charts/echarts/optionTypes'
import { LEGEND_FONT_SIZE } from '../components/charts/legendStyle'
import { FONT_STACK, THEME } from '../registry/toolkit'

type ControlValue = string | number | boolean
interface ControlOptions {
  min?: number
  max?: number
  step?: number
  options?: ControlValue[] | Record<string, ControlValue>
}
interface ExampleApp {
  config?: Record<string, ControlValue | (() => void)> & { onChange?: () => void }
  configParameters?: Record<string, ControlOptions>
  onresize?: () => void
}
interface ProgramSettings {
  dependencies: string[]
  assets: string[]
  world: boolean
}
type Program = (chart: EChartsType, app: ExampleApp, url: (file: string) => string, cdn: string, image: typeof Image,
  xhr: typeof ExampleBinaryRequest) => { option?: EChartsOption; css?: string }

interface ScriptDeferred {
  resolve: () => ScriptDeferred
  reject: (reason: string) => ScriptDeferred
  promise: () => unknown
}
interface ExampleWindow extends Window {
  echarts: typeof import('echarts')
  $: { Deferred: () => ScriptDeferred; getScript: (url: string) => unknown }
  runOfficialExample: (settings: ProgramSettings, program: Program) => void
  zxExampleAsset: (file: string) => Promise<Blob>
  zxExampleScript: (file: string) => Promise<void>
}

const scope = window as unknown as ExampleWindow
const page = document.documentElement
const chartElement = document.getElementById('chart')!
const controlsElement = document.getElementById('controls')!
const status = document.getElementById('state')!
const english = page.lang === 'en'

function registerSampleTheme(echarts: typeof import('echarts')) {
  const theme = chartTheme(getComputedStyle(page), {})
  const axes = {
    axisLine: { lineStyle: { color: theme.grid } },
    axisTick: { lineStyle: { color: theme.grid } },
    axisLabel: { color: theme.muted },
    nameTextStyle: { color: theme.ink },
    splitLine: { lineStyle: { color: theme.grid, type: 'dashed' } },
    splitArea: { areaStyle: { color: ['transparent', theme.resolve(THEME.tile)] } },
  }
  const ink = { color: theme.ink }
  const muted = { color: theme.muted }
  const thumbnail = page.dataset.thumbnail === 'true'
  echarts.registerTheme('zx-chart-sample', {
    darkMode: page.dataset.theme === 'dark',
    color: Array.from({ length: 10 }, (_, index) => theme.color(index)),
    textStyle: { fontFamily: FONT_STACK, fontSize: 12, ...ink },
    title: { textStyle: { ...ink, fontSize: 15 }, subtextStyle: muted },
    legend: { textStyle: { ...ink, fontSize: thumbnail ? 12 : LEGEND_FONT_SIZE }, inactiveColor: theme.muted },
    categoryAxis: axes, valueAxis: axes, logAxis: axes, timeAxis: axes,
    tooltip: {
      backgroundColor: theme.tip, borderColor: theme.grid, textStyle: { ...ink, fontSize: 12 },
      axisPointer: { lineStyle: { color: theme.muted }, crossStyle: { color: theme.muted } },
    },
    toolbox: { iconStyle: { borderColor: theme.muted }, emphasis: { iconStyle: { borderColor: theme.accent } } },
    visualMap: { textStyle: ink },
    ...(thumbnail && page.dataset.example !== 'graphic-stroke-animation' ? { animation: false } : {}),
  })
}

class ExampleImage extends Image {
  constructor(width?: number, height?: number) {
    super(width, height)
    // The sandbox has an opaque origin. Let examples read packaged textures into a canvas.
    this.crossOrigin = 'anonymous'
  }
}

function fail(error: unknown): void {
  page.dataset.state = 'error'
  const message = error instanceof Error ? error.message : String(error)
  status.textContent = english ? `Example failed to render: ${message}` : `示例渲染失败：${message}`
  status.setAttribute('role', 'alert')
  console.error(error)
}

window.addEventListener('error', event => {
  if (event.target instanceof HTMLScriptElement) fail(`Missing script: ${event.target.src}`)
  else if (event instanceof ErrorEvent) fail(event.error ?? event.message)
}, true)
window.addEventListener('unhandledrejection', event => fail(event.reason))

class ExampleBinaryRequest {
  private file = ''
  responseType = 'arraybuffer'
  response: ArrayBuffer | null = null
  onload?: () => void

  open(method: string, file: string): void {
    if (method !== 'GET' || !file.endsWith('.bin')) throw new Error('Example requests use packaged binary data')
    this.file = file
  }

  send(): void {
    void (async () => {
      this.response = await (await scope.zxExampleAsset(this.file)).arrayBuffer()
      this.onload?.()
    })().catch(fail)
  }
}

function renderControls(app: ExampleApp): void {
  const config = app.config
  if (!config) return
  const details = document.createElement('details')
  const summary = document.createElement('summary')
  summary.textContent = english ? 'Settings' : '示例设置'
  const fields = document.createElement('div')
  for (const [key, value] of Object.entries(config)) {
    if (key === 'onChange') continue
    const settings = app.configParameters?.[key]
    if (typeof value === 'function') {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = key
      button.onclick = () => value.call(config)
      fields.append(button)
      continue
    }
    const label = document.createElement('label')
    label.textContent = key
    const update = (next: ControlValue) => { config[key] = next; config.onChange?.() }
    if (settings?.options) {
      const select = document.createElement('select')
      const choices = Array.isArray(settings.options)
        ? settings.options.map(choice => [String(choice), choice] as const) : Object.entries(settings.options)
      for (const [index, [name, choice]] of choices.entries()) {
        const option = new Option(name, String(index), false, choice === value)
        select.add(option)
      }
      select.onchange = () => update(choices[select.selectedIndex][1])
      label.append(select)
    } else {
      const input = document.createElement('input')
      if (typeof value === 'boolean') {
        input.type = 'checkbox'
        input.checked = value
      } else if (typeof value === 'number') {
        input.type = 'number'
        input.min = settings?.min === undefined ? '' : String(settings.min)
        input.max = settings?.max === undefined ? '' : String(settings.max)
        input.step = settings?.step === undefined ? 'any' : String(settings.step)
        input.value = String(value)
      } else {
        input.value = value
      }
      input.onchange = () => {
        if (!input.checkValidity() || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))) return
        update(input.type === 'checkbox' ? input.checked : input.type === 'number' ? input.valueAsNumber : input.value)
      }
      label.append(input)
    }
    fields.append(label)
  }
  if (fields.childElementCount > 0) {
    details.append(summary, fields)
    controlsElement.append(details)
  }
}

scope.runOfficialExample = (settings, program) => {
  void (async () => {
    const echarts = scope.echarts
    for (const file of settings.dependencies) await scope.zxExampleScript(file)
    const scripts = new Set(settings.dependencies)
    if (scripts.size) {
      scope.$.getScript = (url: string) => {
        const task = scope.$.Deferred()
        return (scripts.has(url) ? task.resolve() : task.reject(`Unpackaged example script: ${url}`)).promise()
      }
    }
    if (settings.world) {
      const geometry = await scope.zxExampleAsset('data/asset/geo/world.json')
      echarts.registerMap('world', JSON.parse(await geometry.text()))
    }
    const urls = new Map(await Promise.all(settings.assets.map(async file => {
      const url = URL.createObjectURL(await scope.zxExampleAsset(file))
      return [file, url] as const
    })))
    registerSampleTheme(echarts)
    const chart = echarts.init(chartElement, 'zx-chart-sample', {
      renderer: 'canvas', locale: english ? 'EN' : 'ZH',
    })
    const app: ExampleApp = {}
    const setOption = chart.setOption.bind(chart)
    chart.setOption = (...args: Parameters<typeof setOption>) => {
      setOption(...args)
      if (page.dataset.state !== 'error') page.dataset.state = 'ready'
    }
    const observer = new ResizeObserver(() => { chart.resize(); app.onresize?.() })
    observer.observe(chartElement)
    const result = program(chart, app, file => {
      const url = urls.get(file)
      if (!url) throw new Error(`Unpackaged example asset: ${file}`)
      // ECharts GL detects HDR textures by the URL suffix.
      return file.endsWith('.hdr') ? url + '#texture.hdr' : url
    }, 'cdn/', ExampleImage, ExampleBinaryRequest)
    if (result.css) {
      const style = document.createElement('style')
      style.textContent = result.css
      document.head.append(style)
    }
    if (result.option) chart.setOption(result.option)
    renderControls(app)
    window.setTimeout(() => {
      if (page.dataset.state === 'loading') fail(english ? 'No chart was produced.' : '示例未生成图表。')
    }, 30000)
    window.addEventListener('pagehide', () => {
      observer.disconnect()
      chart.dispose()
      for (const url of urls.values()) URL.revokeObjectURL(url)
    }, { once: true })
  })().catch(fail)
}
