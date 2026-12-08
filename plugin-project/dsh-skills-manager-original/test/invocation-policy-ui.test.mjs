import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';

// 从 src/client.ts 源码中提取目标函数，保持测试直接针对真实源码
const source = await readFile(new URL('../src/client.ts', import.meta.url), 'utf8');
const h = (type, props, ...children) => ({
  type,
  props: props || {},
  children: children.flat(Infinity).filter(x => x != null && typeof x !== 'boolean')
});

// 提取字典
const dictMatch = source.match(/var DICT\s*=\s*(\{[\s\S]*?\n {4}\});/);
assert.ok(dictMatch, 'DICT 定义必须存在');
const DICT = new Function(`return ${dictMatch[1]};`)();

const tZh = (key, params) => {
  let text = DICT.zh[key] || key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return text;
};

const tEn = (key, params) => {
  let text = DICT.en[key] || key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return text;
};

// 1. 验证多语言词条对齐（只保留业务真实需要的词条，清理死词条）
const requiredKeys = [
  'invocation.manualOnly',
  'invocation.manualOnlyTip',
  'detail.invocation',
  'detail.policy.all',
  'detail.policy.manualOnly',
  'detail.policy.blocked',
  'token.badgeTip.manualOnly',
  'token.badgeTip.blocked',
  'token.badgeTip.disabled',
  'token.badgeTip.shadowed',
  'token.note.manualOnly',
  'token.note.blocked',
  'token.note.disabled',
  'token.note.shadowed',
];

for (const key of requiredKeys) {
  assert.ok(DICT.zh[key], `DICT.zh 必须包含词条 ${key}`);
  assert.ok(DICT.en[key], `DICT.en 必须包含词条 ${key}`);
}

// 2. 验证调用方式判定函数导出与行为
const fnStart = source.indexOf('    function skillDeclaredInvocationKind(');
const fnEnd = source.indexOf('    function countKey(', fnStart);
assert.ok(fnStart >= 0 && fnEnd > fnStart, '必须存在 skillDeclaredInvocationKind 辅助函数');

// P3-1 验证死代码已清理：源码中不应再包含 skillEffectiveInvocationKind
assert.equal(source.includes('function skillEffectiveInvocationKind'), false, '必须清除生产死代码 skillEffectiveInvocationKind');

const fnBlock = stripTypeScriptTypes(source.slice(fnStart, fnEnd));
const { skillDeclaredInvocationKind, isSkillEnabled } = new Function(
  fnBlock + '\nreturn { skillDeclaredInvocationKind, isSkillEnabled };'
)();

// 默认全开
const defaultSkill = {
  modelInvocable: true,
  userInvocable: true,
  managerEnabled: true
};
assert.equal(skillDeclaredInvocationKind(defaultSkill), 'all');

// 仅手动（disable-model-invocation: true）
const manualOnlySkill = {
  modelInvocable: false,
  userInvocable: true,
  managerEnabled: true
};
assert.equal(skillDeclaredInvocationKind(manualOnlySkill), 'manual');

// 双关技能（两个开关都关）
const noneSkill = {
  modelInvocable: false,
  userInvocable: false,
  managerEnabled: true
};
assert.equal(skillDeclaredInvocationKind(noneSkill), 'none');

// 调用策略非法（invocationPolicyValid: false）：宿主解析失败直接丢弃，声明调用方式必须判定为 'none'（不可调用）
const invalidPolicySkill = {
  modelInvocable: false,
  userInvocable: true,
  invocationPolicyValid: false,
  managerEnabled: true
};
assert.equal(skillDeclaredInvocationKind(invalidPolicySkill), 'none', '策略非法的技能在宿主中被丢弃，声明调用方式必须判为 none');

// 3. 验证徽标渲染与防视觉冗余：
// P2-1 核心修复：只有 manual 才渲染徽标；all、none 绝不渲染徽标！
// P2-2 核心修复：必须使用宿主原语 Tag（tone="neutral"）而非手绘 span
const badgeFnStart = source.indexOf('      function renderInvocationBadge(');
const badgeFnEnd = source.indexOf('      function renderSkillStatusIcon(', badgeFnStart);
assert.ok(badgeFnStart >= 0 && badgeFnEnd > badgeFnStart, '必须包含 renderInvocationBadge 函数');

const HostTagMock = function HostTag(props) { return h('HostTag', props, props.children); };
const badgeFnBlock = stripTypeScriptTypes(source.slice(badgeFnStart, badgeFnEnd));
const { renderInvocationBadge } = new Function(
  'h', 't', 'skillDeclaredInvocationKind', 'HostTag',
  badgeFnBlock + '\nreturn { renderInvocationBadge };'
)(h, tZh, skillDeclaredInvocationKind, HostTagMock);

assert.equal(renderInvocationBadge(defaultSkill), null, '默认技能绝不渲染徽标');
assert.equal(renderInvocationBadge(noneSkill), null, 'P2-1 防护：双关技能绝不能误渲染徽标');

const manualBadgeZh = renderInvocationBadge(manualOnlySkill);
assert.ok(manualBadgeZh, '仅手动技能必须渲染徽标');
assert.equal(manualBadgeZh.props.className, 'dssm-invocation-badge');
assert.equal(manualBadgeZh.props.title, '模型不可自动感知；聊天框输入 / 可手动调用', 'P2-A 防护：外层 span 必须承载 title 以产生原生 Tooltip');
const innerTagZh = manualBadgeZh.children[0];
assert.equal(innerTagZh.props.tone, 'neutral', 'P2-2 防护：内层必须使用宿主 Tag 原语的 neutral tone');
assert.equal(innerTagZh.children[0], '仅手动');

const { renderInvocationBadge: renderInvocationBadgeEn } = new Function(
  'h', 't', 'skillDeclaredInvocationKind', 'HostTag',
  badgeFnBlock + '\nreturn { renderInvocationBadge };'
)(h, tEn, skillDeclaredInvocationKind, HostTagMock);
const manualBadgeEn = renderInvocationBadgeEn(manualOnlySkill);
assert.equal(manualBadgeEn.children[0].children[0], 'Manual only');

// 4. 验证搜索匹配支持
const matchFnStart = source.indexOf('    function matchSkillQuery(');
const matchFnEnd = source.indexOf('    function filterSkills<', matchFnStart);
assert.ok(matchFnStart >= 0 && matchFnEnd > matchFnStart, 'matchSkillQuery 必须存在');

const matchFnBlock = stripTypeScriptTypes(source.slice(matchFnStart, matchFnEnd));
const { matchSkillQuery } = new Function(
  'DICT', 'skillDeclaredInvocationKind',
  'function normalizeSkillQuery(query) { return String(query == null ? "" : query).trim().toLowerCase(); }\n' +
  matchFnBlock + '\nreturn { matchSkillQuery };'
)(DICT, skillDeclaredInvocationKind);

assert.equal(matchSkillQuery(defaultSkill, '手动'), false, '默认技能搜手动不应命中');
assert.equal(matchSkillQuery(noneSkill, '手动'), false, '双关技能搜手动不应命中');
assert.equal(matchSkillQuery(manualOnlySkill, '手动'), true, '仅手动技能搜手动必须命中');
assert.equal(matchSkillQuery(manualOnlySkill, '仅手动'), true, '仅手动技能搜仅手动必须命中');
assert.equal(matchSkillQuery(manualOnlySkill, 'manual'), true, '仅手动技能搜 manual 必须命中');

// 5. 主界面上的调用标识可复用；详情与校验由桌面端集成测试覆盖。
function extractText(node) {
  if (!node) return [];
  if (typeof node === 'string') return [node];
  return (node.children || []).flatMap(extractText);
}

// 6. P3-3 装配层真实渲染覆盖（防变异穿透：防止行渲染漏挂徽标与 token 徽标）
const tokenBadgeStart = source.indexOf('      function renderTokenBadge(');
const tokenBadgeEnd = source.indexOf('      function renderSkillStatusIcon(', tokenBadgeStart);
assert.ok(tokenBadgeStart >= 0 && tokenBadgeEnd > tokenBadgeStart, 'renderTokenBadge 必须存在');
const tokenBadgeBlock = stripTypeScriptTypes(source.slice(tokenBadgeStart, tokenBadgeEnd));
const makeTokenHelpers = new Function(
  'h', 't', 'skillDeclaredInvocationKind', 'isSkillEnabled',
  tokenBadgeBlock + '\nreturn { renderTokenBadge };'
);
const { renderTokenBadge: realRenderTokenBadge } = makeTokenHelpers(h, tZh, skillDeclaredInvocationKind, isSkillEnabled);

const skillStart = source.indexOf('      function renderSkill(root:');
const skillEnd = source.indexOf('      var rows =', skillStart);
assert.ok(skillStart >= 0 && skillEnd > skillStart, 'renderSkill 必须存在');

const skillBlock = stripTypeScriptTypes(source.slice(skillStart, skillEnd));
const makeRenderSkill = new Function(
  'h', 't', 'isSkillEnabled', 'renderInvocationBadge', 'renderTokenBadge', 'renderSkillStatusIcon', 'SkillSwitch', 'renderLinkedNote', 'renderFallback', 'SourceSelect', 'moreIcon', 'busy', 'filters', 'allRoots', 'draggingRef', 'post', 'openDetail', 'setSkillNoteText', 'setModal', 'rootDisplayName', 'skillDisplay', 'SkillFileIcon',
  skillBlock + '\nreturn renderSkill;'
);

const fakeRoot = { key: 'dsh', toggleable: true, mutable: true, enabled: true, categories: [] };
const renderSkillTested = makeRenderSkill(
  h, tZh, () => true, renderInvocationBadge, realRenderTokenBadge, () => null, function SkillSwitch() { return h('switch'); }, () => null, () => null, function SourceSelect() {}, () => null, false, {}, [fakeRoot], { current: null }, () => Promise.resolve(), () => {}, () => {}, () => {}, () => 'DSH',
  (_root, skill) => ({title: skill.declaredName || skill.name, description: skill.description, icon: 'markdown'}),
  function SkillFileIcon() { return h('icon'); }
);

function findVNode(node, predicate) {
  if (!node || typeof node !== 'object') return null;
  if (predicate(node)) return node;
  for (const child of node.children || []) {
    const found = findVNode(child, predicate);
    if (found) return found;
  }
  return null;
}

const manualRow = renderSkillTested(fakeRoot, { name: 'my-manual-tool', ...manualOnlySkill });
const manualBadgeFound = findVNode(manualRow, n => n.props && n.props.className === 'dssm-invocation-badge');
assert.ok(manualBadgeFound, 'P3-3 变异防御：仅手动技能的列表行 DOM 中必须真实装配 dssm-invocation-badge 徽标');

const defaultRow = renderSkillTested(fakeRoot, { name: 'my-default-tool', ...defaultSkill });
const defaultBadgeFound = findVNode(defaultRow, n => n.props && n.props.className === 'dssm-invocation-badge');
assert.equal(defaultBadgeFound, null, 'P3-3 变异防御：默认技能的列表行 DOM 中绝不能装配徽标');

const noneRow = renderSkillTested(fakeRoot, { name: 'my-none-tool', ...noneSkill });
const noneBadgeFound = findVNode(noneRow, n => n.props && n.props.className === 'dssm-invocation-badge');
assert.equal(noneBadgeFound, null, 'P3-3 变异防御：双关技能的列表行 DOM 中绝不能装配徽标');

// Compact Settings rows show the invocation badge and keep token counts in the detail view.
const tokenRow = renderSkillTested(fakeRoot, { name: 'my-token-tool', descriptionTokens: 42, bodyTokens: 88, ...defaultSkill });
assert.equal(findVNode(tokenRow, node => node.props?.className === 'dssm-token-badge'), null);

const badge = realRenderTokenBadge(42, 88, defaultSkill);
assert.ok(extractText(badge).join('').includes('≈42'));
assert.ok(badge.props.title.includes('常驻系统提示词'));
assert.equal(badge.props.tabIndex, 0);
assert.equal(badge.props.role, 'note');
assert.ok(realRenderTokenBadge(15, 60, manualOnlySkill).props.title.includes('仅手动调用，不常驻系统提示词'));
assert.ok(realRenderTokenBadge(20, 50, { ...defaultSkill, enabled: false }).props.title.includes('未启用，不常驻系统提示词'));
assert.ok(realRenderTokenBadge(10, 30, { ...noneSkill, enabled: true }).props.title.includes('不可调用'));
assert.ok(realRenderTokenBadge(12, 25, { ...invalidPolicySkill, enabled: true }).props.title.includes('不可调用'));
const shadowedSkill = { ...defaultSkill, shadowedBy: { root: 'dsh', name: 'my-dup' } };
assert.ok(realRenderTokenBadge(18, 35, shadowedSkill).props.title.includes('被同名技能覆盖'));

// 7. 独立详情视图同时呈现原始声明、有效权限和 token 估算。
const viewSource = await readFile(new URL('../src/skill-inspection.ts', import.meta.url), 'utf8');
const renderedSource = stripTypeScriptTypes(viewSource.slice(viewSource.indexOf('export function SkillInspectionView')).replace('export function', 'function'));
const makeInspection = new Function(
  'h', 'useState', 'useId', 'Button', 'SegmentedTabs', 'css', 'skillIconCss', 'SkillFileIcon', 'inferSkillIcon', 'SkillSwitch', 'skillSwitchCss',
  renderedSource + '\nreturn SkillInspectionView;'
);
const inspectionView = makeInspection(h, initial => [initial, () => {}], () => 'skill', 'button', 'tabs', '', '', 'icon', () => 'skill', 'switch', '');
const inspected = inspectionView({
  t: tZh, item: { name: 'test', title: '测试', status: { on: true, locked: false } },
  initial: 'validation', formatDiagnostic: () => '', toggleStatus: () => {},
  inspection: {
    detail: { body: '步骤', document: '完整原文', descriptionTokens: 50, bodyTokens: 120 },
    validation: { valid: true, active: true, inLibrary: true, files: [], diagnostics: [],
      checks: { structure: true, files: true, invocation: true },
      declaredInvocation: { modelInvocable: false, userInvocable: true },
      effectiveInvocation: { modelInvocable: false, userInvocable: true } },
  },
});
const inspectionText = extractText(inspected).join(' ');
assert.ok(inspectionText.includes('文件声明') && inspectionText.includes('当前生效'));
assert.ok(inspectionText.includes('模型调用 关闭 关闭') && inspectionText.includes('手动调用 允许 允许'));
assert.ok(inspectionText.includes('简介 ≈50 token') && inspectionText.includes('正文 ≈120 token'));
assert.deepEqual(findVNode(inspected, node => node.type === 'switch').props.on, true);

// 8. 验证 CSS 样式包含徽标定义与详情策略定义
assert.match(source, /\.dssm-invocation-badge\{/, 'CSS 样式中必须定义 .dssm-invocation-badge');
assert.match(viewSource, /\.zx-inspection-policy/);
assert.match(source, /\.dssm-token-badge:focus-visible\{/, 'CSS 样式中必须定义 .dssm-token-badge:focus-visible 焦点环以保证 a11y');

const switchSource = await readFile(new URL('../src/skill-switch.ts', import.meta.url), 'utf8');
const catalogSource = await readFile(new URL('../src/library-catalog.ts', import.meta.url), 'utf8');
for (const surface of [source, catalogSource, viewSource]) assert.match(surface, /import .*SkillSwitch.* from "\.\/skill-switch\.js"/);
assert.match(switchSource, /button\.zx-skill-switch\[aria-checked=true\]\{background:#209b61/);

console.log('invocation-policy-ui 全部 8 项单元测试（含双端装配层与防伪防御）全部通过！');
