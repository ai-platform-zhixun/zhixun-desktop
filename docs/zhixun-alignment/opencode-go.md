# C02 · OpenCode Go development preview

English | [中文](opencode-go.zh.md)

## Entry and scope

The Windows RC2 combined development preview adds DeepSeek V4.1 Flash under OpenCode Go in the composer model menu. MiMo-V2.6-Flash stays the default without a stored preference. A selection applies to the next message and new sessions. Users can switch back to MiMo. People Insights has its own selector. Start a professional interpretation to call the selected model. This local choice leaves the global preference intact. Existing page text alone cannot establish a successful call.

F054 and F306–F313 in `apps/desktop/resources/desktop-pilot.patch.yml` allow only `deepseek-v4.1-flash` on the added `opencode-go` route and keep MiMo and enterprise providers. The OpenAI-compatible route reads `OPENCODE_API_KEY` from the process environment. Keys stay outside packages and plugins. The catalog remains visible without a credential. On failure select another model or restart after supplying the credential. H008 and H009 retain managed selection and preference restoration. H090 and K197 use the existing plugin directory and permissions. Basic Office retains the enterprise gateway. Research uses model.json. No Web or Linux deployment.

## Requests and upgrades

F314 in `packages/llm/llm-pi-ai/src/adapter.ts` addresses OpenCode Go rejecting requests without x-opencode-session. Chat retains its existing session ID. Only a standalone OpenCode Go request without a session gets a fresh random identifier for pi-ai to send. The identifier is discarded after the call and contains no employee, department or credential data. Other routes receive no new ID. Workbenches outside a conversation share this behavior. Carry F054, provider metadata and adapter behavior through upgrades. Repeat the header test before retiring F314 when upstream handles standalone calls.

## Verification

Use the pinned project dependencies and local Node 24. Run `node --test apps/desktop/tests/desktop-pilot.node.test.mjs apps/desktop/tests/basic-office-overlay.node.test.mjs apps/desktop/tests/research-model.node.test.mjs` and `pnpm.cmd exec vitest run packages/llm/llm-pi-ai/tests/request-headers.spec.ts`. A local mock checks different IDs for two standalone requests, an unchanged chat ID and no extra header on another route. Build an isolated combined candidate with `pnpm.cmd run package:desktop:win:x64:pilot`. Verify the shipped catalog, a live chat reply and a generated workbench interpretation with isolated profiles and simulated statistics. Supply credentials only in the test process.

With the new configuration on the previous client, chat returned a random challenge and the first People Insights request returned 503. A direct call reproduced the upstream 400 MissingSessionID. After the fix, the adapter finished normally both with and without a session, and the plugin generated an hours interpretation on the first call. Image requests and production remain outside this check.
