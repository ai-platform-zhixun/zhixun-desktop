# Standalone Windows research edition

English | [中文](research-edition.zh.md)

## Scope and acceptance

Extract to a writable local folder outside drive C on Windows x64. Run DCE SUPER HARNESS.exe and choose Skip. The lower-left 研发版 button opens settings. Local access needs no Node installation, employee key or enterprise connection. The ZIP excludes the desktop source tree and grants no employee or market authorization. Standard installation and local preview keep their existing admission rules.

Edit model.json beside the executable as UTF-8. The baseURL is the API root, often ending in /v1. The client appends /chat/completions. Set model to the provider model ID and apiKey to the raw key. Prefer HTTPS. HTTP sends credentials in clear text. Use OpenAI Chat Completions with streaming and tools for coding. Exit through the tray, restart and start a new chat. A blank template allows local work. A missing or malformed file prompts correction. Neither falls back to the deployment gateway. The local file stores the key in plain text. Forward only the original ZIP.

## Building and upgrading

| ID | Condition and behavior | Regression |
| --- | --- | --- |
| D03 F298 | --research requires Windows x64, --pilot and --dir and sets dshResearchEdition | package-target.spec.ts rejects installers and non-pilot builds |
| A09 F299 F300 | Welcome offers Skip only. Main rejects employee keys. Account settings show the edition and open general settings | welcome-renderer.client.spec.tsx and apply.client.spec.ts cover standard and research behavior |
| C02 F301 | Only research builds remove deployment routes and defaults while keeping other policies | Compare packaged resources/desktop-pilot.patch.yml with generated research.patch.yml |
| A09 C02 H087 | Main supplies a separate catalog and DSH_RESEARCH_API_KEY reference to Host. Exit releases the process. Identity stays signed-out | research-model.node.test.mjs covers invalid settings, key exclusion from the derived file and rejection of personal archives. Verify path, model, authorization and restart on Windows |

Use the RC2 checkout, cached inputs and an isolated DSH_DESKTOP_TARGET_BUILD_DIR. Follow [desktop assembly](desktop-rc2.md) to generate and verify the manifest. This build uses the seven plugins and approved digest from [Office 0.30.20](office-authority-0.30.20.md). Port the behavior only to standalone research builds. Keep model.json local and exclude personal data when packaging. Standard installations, default preview and production Web stay unchanged.

```powershell
pnpm.cmd run package:desktop:win:x64:pilot --dir --research
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
node scripts/zhixun-research-zip.mjs "$env:DSH_DESKTOP_TARGET_BUILD_DIR/unsigned-artifacts/win-unpacked" "$env:DSH_DESKTOP_TARGET_BUILD_DIR/DCE-RD.zip"
```

## Verification

Windows x64, DSH 0.3.0-rc.2, unsigned standalone development build. Source tests cover packaging, welcome, account settings and model input. Recipient provider, enterprise and production environments remain unverified. Unpublished.

Built on Windows x64 on 2026-12-24 with Node 24.22.2 and pnpm 11.28.5. The build machine was below the required Node 24.22.3. The offline runtime includes 24.22.3. All 278 Vitest checks and 39 desktop Node tests passed. The excluded plugin checks passed on the packaged application. ZIP size was 718,904,041 bytes across 8,740 files. SHA256 was 2bab25d613116f9134a4cc97a3ad40ede66bb55d150299ed56260869c3c5e139. Extracted outside drive C to a path with spaces and Chinese characters. With development tools removed from PATH, Skip left identity signed-out with empty employee credentials. The launcher showed 研发版 at 1246 pixels in light mode and 1106 and 936 in dark mode. Expand the sidebar at narrow widths. Two model IDs and mock credentials were tested across restarts against a loopback HTTP server. Both runs verified /v1/chat/completions, model ID, Bearer header, visible response and clean shutdown. Live provider tool use remains untested.
