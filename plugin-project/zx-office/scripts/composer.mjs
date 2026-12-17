import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// The workbenches are isolated frames. Bring in just the desktop action's SVGs,
// rules and resolved colors at build time, without loading the host UI runtime.
const client = new URL('../../../packages/client/', import.meta.url)
const bar = 'ui-conversation/src/client/skeleton/InputBar'
const load = path => readFileSync(new URL(path, client), 'utf8').replaceAll('\r\n', '\n')
const source = load(bar + '.tsx')
const styles = load(bar + '.module.css')
const theme = load('ui-theme/src/styles/design-platform.css')

function required(text, pattern) {
  const match = text.match(pattern)
  assert.ok(match, 'Desktop composer source changed: ' + pattern)
  return match[1]
}
const stop = required(source, /{primaryStops \? \(\s*(<svg\b[^]*?<\/svg>)/)
const send = required(source, /<IconTriangleRightFillRegular [^]*?\) : \(\s*(<svg\b[^]*?<\/svg>)/)
assert.match(stop, /<rect /)
assert.match(send, /<path /)
function palette(scope) {
  const rules = [...theme.matchAll(/^([^{\n]+) \{([^}]+)\}/gm)]
    .filter(([, selector]) => selector === scope).map(([, , body]) => body).join('\n')
  return ['button-info-fill', 'button-info-hover', 'label-on-color'].map(name => {
    const key = '--dsw-alias-' + name
    const token = required(rules, new RegExp(key + ': var\\((--[\\w-]+)\\)'))
    const value = required(rules, new RegExp(token + ': ([^;]+);'))
    return key + ': ' + value + ';'
  }).join('\n')
}
const light = palette('body')
const dark = palette('body[data-ds-dark-theme]')
const selector = '.ai-input-footer .ai-send-btn'
const css = `
${selector} {
  ${light}
  ${required(styles, /^\.primary \{([^}]+)\}/m)}
  box-sizing: border-box;
  padding: 0;
  margin-left: auto;
}
[data-theme='dark'] ${selector} { ${dark} }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']):not([data-theme='dark']) ${selector} { ${dark} }
}
@media (hover: hover) {
  ${selector}:hover:not(:disabled) { ${required(styles, /\.primary:hover:not\(:disabled\) \{([^}]+)\}/)} }
}
${selector}:disabled { ${required(styles, /^\.primary:disabled \{([^}]+)\}/m)} }
`

// The pinned Word and Slides panels own the chat state. In Sheets it lives
// in App and flows through ExcelShell to AiChatPanel.
function withoutAccounting(file, code, replace) {
  const change = (from, to = '') => { code = replace(code, from, to) }
  change('  type AiTokenUsageView,\n')
  if (file.endsWith('/App.tsx') || file.endsWith('/AiPanel.tsx')) {
    change('  addTokenUsage,\n')
    change(required(code, /(  \/\*\* tokens billed so far[^\n]*\n  const runUsageRef = [^\n]+\n  \/\*\* tokens billed across[^\n]*\n  const \[sessionUsage, setSessionUsage\] = [^\n]+\n)/))
    change(required(code, /(        onUsage: \(usage\) => \{\n          runUsageRef[^\n]+\n          setSessionUsage[^\n]+\n          patchLastAssistant[^\n]+\n        \},\n)/))
    code = code.replace(/^ +runUsageRef\.current = undefined\n/gm,'')
  }
  if (file.endsWith('/App.tsx')) {
    change('        {...(sessionUsage !== undefined ? { sessionUsage } : {})}\n')
    return code
  }
  if (file.includes('/sheets/')) {
    change('  sessionUsage,\n')
    change(required(code, /(  \/\*\* tokens billed across the session[^\n]+\n  readonly sessionUsage\?: AiTokenUsageView[^\n]*\n)/))
    if (file.endsWith('/ExcelShell.tsx')) {
      change('          sessionUsage={sessionUsage}\n')
      return code
    }
  }
  change(required(code, /(  \/\*\* tokens the provider billed for this reply[^\n]+\n  (?:readonly )?usage\?: AiTokenUsageView[^\n]*\n)/))
  return code
}

export function withComposer(file, code, replace) {
  if (!/\/apps\/(docs|sheets|slides)\/src\/renderer\//.test(file)) return code
  if (/\/(?:ai\/Ai(?:Chat)?Panel|sheets\/src\/renderer\/(?:App|ExcelShell))\.tsx$/.test(file)) {
    code = withoutAccounting(file,code,replace)
  }
  // This is a reviewed draft, never an instruction to auto-run an AI turn.
  if (file.endsWith('/docs/src/renderer/App.tsx')) {
    const anchor='  const setAiPreset = hostAi.setPreset'
    return replace(code,anchor,anchor+`
  useEffect(()=>{
    const compose=(e:CustomEvent<string>)=>{ setShowAi(true); setAiPresetRaw({text:e.detail,nonce:Date.now(),autoRun:false}); e.preventDefault() }
    window.addEventListener('zx-compose',compose)
    return ()=>window.removeEventListener('zx-compose',compose)
  },[])`)
  }
  if (file.endsWith('/sheets/src/renderer/ExcelShell.tsx')) {
    const anchor='  const aiSidebarEnabled = useAiSidebarEnabled(setIsCopilotOpen)'
    return replace(code,anchor,anchor+`
  useEffect(()=>{
    const expand=()=>setIsCopilotOpen(true)
    window.addEventListener('zx-compose',expand)
    return ()=>window.removeEventListener('zx-compose',expand)
  },[])`)
  }
  if (file.endsWith('/renderer/main.tsx')) {
    code = replace(code, "import '@genoffice/ui/ai-usage.css'\n", '')
    return replace(code, "import '@genoffice/ui/ai-model-picker.css'\n", '')
  }
  if (file.endsWith('/renderer/styles.css')) {
    const old = required(code, /(\/\* icon-only enter key:[^]*?\.ai-send-btn\.ai-stop-btn:hover \{[^}]*\})/)
    return replace(code, old, css)
  }
  if (!/\/ai\/Ai(Chat)?Panel\.tsx$/.test(file)) return code
  const change = (from, to = '') => { code = replace(code, from, to) }
  change('  AiUsageChip,\n')
  change(required(code, /( *\{(?:entry\.role === 'assistant' && )?entry\.usage && \(\s*<div className="ai-message-usage">\s*<AiUsageChip usage=\{entry\.usage\} lang=\{lang\} \/>\s*<\/div>\s*\)\}\n)/))
  change('              {sessionUsage && <AiUsageChip usage={sessionUsage} session lang={lang} />}\n')
  change('  AiModelPicker,\n  type AiModelPickerBridge,\n')
  change(required(code, /(const MODEL_BRIDGE: AiModelPickerBridge = \{[^]*?\n\}\n\n)/))
  change('              <AiModelPicker bridge={MODEL_BRIDGE} lang={lang} />\n')
  change(required(code, /(import sendEnterOn [^\n]+\nimport sendEnterOff [^\n]+\nimport sendStop [^\n]+\n)/))
  if(file.includes('/apps/slides/')){
    change('<img src={sendStop} alt="" aria-hidden />',stop)
    change('<img src={input.trim() ? sendEnterOn : sendEnterOff} alt="" aria-hidden />',send)
    return code
  }
  change(required(code, /(          sendIconEnabled=\{<img [^\n]+\n          sendIconDisabled=\{<img [^\n]+\n          stopIcon=\{<img [^\n]+)/),
    '          sendIconEnabled={' + send + '}\n          stopIcon={' + stop + '}')
  return code
}
