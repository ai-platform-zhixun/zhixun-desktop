// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PersonalSection } from '../src/client/PersonalSection.tsx'
import type { PersonalBridge, PersonalSnapshot } from '../src/types.ts'
afterEach(cleanup)
const initial: PersonalSnapshot = { version: '1', style: 'balanced', rules: [], supplement: '', sync: 'synced',
  identity: { name: '张明', salutation: '张总', company: '集团', title: '总监', category: '管理', department: '财务部' } }
function setup() {
  let change = () => {}
  const bridge: PersonalBridge = {
    read: vi.fn(async () => initial),
    save: vi.fn(async edit => ({ ...initial, ...edit, version: '2' })),
    onIdentityChange(listener) { change = listener; return () => {} },
  }
  render(<PersonalSection personal={bridge} />)
  return { bridge, change: () => change() }
}
it('shows choices without identity or persistent guidance, saves as one edit and confirms reset', async () => {
  const { bridge } = setup()
  await screen.findByLabelText('自定义补充')
  expect(screen.queryByText(/张总|张明|财务部|集团|企业统一维护|已同步|示例|仅本机|可多选|根据问题|铺垫|随对话|偏好会/)).toBeNull()
  expect(screen.getByLabelText('自定义补充').getAttribute('placeholder')).toBeNull()
  expect(screen.getAllByRole('radio').map(item => item.parentElement?.textContent?.trim())).toEqual([
    '默认均衡', '简洁直接', '专业严谨', '亲切自然', '深度分析', '批判思考',
  ])
  expect(screen.getAllByRole('radio')).toHaveLength(6)
  expect(screen.getAllByRole('checkbox')).toHaveLength(9)
  fireEvent.click(screen.getByLabelText(/简洁直接/))
  fireEvent.click(screen.getByLabelText(/列出公式/))
  fireEvent.change(screen.getByLabelText('自定义补充'), { target: { value: '使用中文' } })
  fireEvent.click(screen.getByRole('button', { name: '保存设置' }))
  await screen.findByText(/已保存/)
  expect(bridge.save).toHaveBeenCalledWith({ version: '1', style: 'concise', rules: ['formula'], supplement: '使用中文' })
  fireEvent.click(screen.getByRole('button', { name: '恢复默认' }))
  expect(bridge.save).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByText('确认恢复'))
  await screen.findByText(/已保存/)
  expect(bridge.save).toHaveBeenLastCalledWith({ version: '2', style: 'balanced', rules: [], supplement: '' })
})
it('clears old drafts when identity changes, retries a read and exposes a choice on conflict', async () => {
  const { change, bridge } = setup()
  fireEvent.change(await screen.findByLabelText('自定义补充'), { target: { value: '旧草稿' } })
  vi.mocked(bridge.read).mockRejectedValueOnce(new Error('invalid')).mockResolvedValueOnce({ ...initial, sync: 'conflict' })
  await act(async () => change())
  expect(screen.queryByDisplayValue('旧草稿')).toBeNull()
  fireEvent.click(screen.getByText('重新加载'))
  fireEvent.click(await screen.findByText('采用服务端设置'))
  expect(bridge.save).toHaveBeenCalledWith(expect.objectContaining({ resolve: 'remote' }))
})
