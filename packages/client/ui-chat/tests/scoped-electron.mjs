// Offline Electron fixture for the public workbench. Only the Factory dispatcher
// and locale adapter are simulated. Use the same React instance for both clients.
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

export async function installChatFixture(page) {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const icon = fileURLToPath(new URL('../../../../apps/desktop/resources/dce-harness/icon.png', import.meta.url))
  await page.route('**/icon.png', route => route.fulfill({ path: icon, contentType: 'image/png' }))
  const result = await build({
    root, configFile: false, logLevel: 'error',
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: { '@deepseek-ai/dsh-client-ui-primitives/client': fileURLToPath(new URL('../../ui-primitives/src/client/index.ts', import.meta.url)) },
    },
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false, cssCodeSplit: false, target: 'chrome130',
      lib: { entry: 'scoped-test-entry', formats: ['iife'], name: 'ScopedFixture' },
    },
    plugins: [{
      name: 'scoped-test-entry',
      resolveId(id) { if (id.endsWith('scoped-test-entry')) return root.replaceAll('\\','/') + 'fixture.jsx' },
      load(id) {
        if (!id.endsWith('/fixture.jsx')) return
        return `
          import React from 'react'
          import * as jsx from 'react/jsx-runtime'
          import {createRoot} from 'react-dom/client'
          import '../ui-theme/src/styles/base.css'
          import '../ui-theme/src/styles/gradient-shadow-text.css'
          import '../ui-theme/src/styles/design-platform.css'
          import {installIconSprite} from '../ui-theme/src/client/icon-sprite.ts'
          installIconSprite({effect: setup => setup(), on: () => {}}, undefined)
          import {ScopedConversation} from '../ui-conversation/src/client/skeleton/ScopedConversation.tsx'
          import {ScopedTurn} from './src/client/chat/ScopedTurn.tsx'
          import {ReasoningContent} from './src/client/chat/ReasoningContent.tsx'
          import {zhDesktopPilot} from './src/client/locale.ts'
          import {zh as common} from '../locale/src/locales/zh.ts'
          import {presentationPolicyFor} from './src/client/presentation-policy.ts'
          const components = {'conversation.scoped':ScopedConversation, 'conversation.chat.scoped-turn':ScopedTurn,
            'conversation.chat.reasoning.content':ReasoningContent}
          const t = (key,args={}) => (zhDesktopPilot[key] ?? common[key] ?? key).replace(/[{](\\w+)[}]/g, (_,name)=>args[name])
          const renderFactorySlot = (name,props,options) => components[name]
            ? React.createElement(components[name],{...props,t,renderFactorySlot,desktopPilot:true,
              usePresentation: select => select(presentationPolicyFor('standard'))})
            : options?.fallback
          window.chatFixture = {React,jsx,createRoot,renderFactorySlot}
        `
      },
    }],
  })
  const { output } = Array.isArray(result) ? result[0] : result
  for (const part of output) {
    if (part.type === 'asset' && part.fileName.endsWith('.css')) await page.addStyleTag({ content: part.source })
    if (part.type === 'chunk') await page.addScriptTag({ content: part.code })
  }
  if (!await page.evaluate(() => !!window.chatFixture)) throw Error('Chat fixture failed to load')
}
