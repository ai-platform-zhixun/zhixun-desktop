// Bundled only into the desktop engine's main process. The private key is
// removed from the inherited environment before additional tools are spawned.
const officeKey = (process.env.ZX_OFFICE_MIMO_KEY ?? '').trim()
delete process.env.ZX_OFFICE_MIMO_KEY
function officeSettings(input: Partial<AiSettings> | null | undefined, request: boolean):AiSettings {
  const settings=defaultAiSettings()
  const selected = input?.providers?.mimo?.model
  settings.provider='mimo'
  settings.gskToolsEnabled=false
  settings.providers.mimo={
    model:selected==='mimo-v2.6-pro'?'mimo-v2.6-pro':'mimo-v2.6-flash',
    baseUrl:'https://token-plan-cn.xiaomimimo.com/v1',
    apiKey:request?officeKey:'managed-by-zhixun'
  }
  return settings
}
