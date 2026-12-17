import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { withComposer } from '../scripts/composer.mjs'

for (const kind of ['docs','sheets','slides']) {
  test(`${kind} hides both usage counters without stripping accounting`,async () => {
    const panel = kind === 'sheets' ? 'AiChatPanel' : 'AiPanel'
    const file = `/apps/${kind}/src/renderer/ai/${panel}.tsx`
    const url = new URL('../../../../KnowWork-research/GenOffice-KW' + file,import.meta.url)
    const source = (await readFile(url,'utf8')).replaceAll('\r\n','\n')
    const code = withComposer(file,source,(text,from,to) => {
      assert.equal(text.split(from).length,2)
      return text.replace(from,() => to)
    })
    assert.equal(source.match(/<AiUsageChip\b/g)?.length,2)
    assert.doesNotMatch(code,/AiUsageChip|ai-message-usage|ai-usage-chip/)
    assert.match(code,/sessionUsage/)
  })
}
