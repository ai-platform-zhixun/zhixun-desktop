export const SKILL_ICON_FIELD = "zhixun-icon";
export const CUSTOM_ICON_SIZE = 64;
const pngPrefix = "png-";
const maxPngBytes = 24 * 1024;

export const iconGroups = {
  documents: ["文档办公", "Documents"],
  analysis: ["数据分析", "Analysis"],
  teamwork: ["协作管理", "Teamwork"],
  engineering: ["开发与工具", "Engineering"],
  business: ["财务与运营", "Finance and operations"],
  governance: ["治理与合规", "Governance and compliance"],
} as const;

export const skillIcons = {
  word: ["documents", "Word 文档", "Word document", /\b(?:word|docx)\b|word文档/i],
  ppt: ["documents", "演示文稿", "Presentation", /\b(?:pptx?|presentation|slides)\b|演示文稿|幻灯片|汇报材料/i],
  excel: ["documents", "电子表格", "Spreadsheet", /\b(?:xlsx?|excel|spreadsheet|csv)\b|电子表格|工作簿|数据表|表格/i],
  pdf: ["documents", "PDF 文档", "PDF document", /\bpdf\b/i],
  pen: ["documents", "写作编辑", "Writing", /\b(?:writing|copywriting|editorial|rewrite)\b|写作|撰写|润色|公文/i],
  book: ["documents", "知识手册", "Knowledge", /\b(?:knowledge|handbook|manual|guide)\b|知识|手册|指南/i],
  checklist: ["analysis", "核对清单", "Checklist", /\b(?:checklist|material-check|audit|verification)\b|核对|检查|审计|校验/i],
  chart: ["analysis", "数据图表", "Chart", /\b(?:chart|analys[ie]s|visualization|analytics|dashboard)\b|数据分析|统计|可视化|图表/i],
  calculator: ["analysis", "计算测算", "Calculator", /\b(?:budget|calculator|accounting|finance)\b|财务|预算|测算|核算/i],
  search: ["analysis", "检索研究", "Research", /\b(?:research|retrieval|search)\b|检索|搜索|研究|调研/i],
  shield: ["analysis", "风险合规", "Risk and compliance", /\b(?:risk|compliance|security)\b|风控|风险|合规|安全审查/i],
  scales: ["analysis", "法规政策", "Legal and policy", /\b(?:legal|regulation|legislation)\b|法律|法规|政策/i],
  meeting: ["teamwork", "会议纪要", "Meeting notes", /\b(?:meeting|minutes)\b|会议|纪要/i],
  calendar: ["teamwork", "日程计划", "Calendar", /\b(?:calendar|schedule|agenda|roadmap)\b|日程|计划|预约/i],
  people: ["teamwork", "团队与人事", "People", /\b(?:hiring|recruitment|hr|talent|team)\b|招聘|人事|人力|人才|团队/i],
  mail: ["teamwork", "沟通邮件", "Communication", /\b(?:email|mail|communication)\b|邮件|沟通|通知/i],
  branch: ["engineering", "代码版本", "Version control", /\b(?:git|github|version-control)\b|版本管理|源码管理/i],
  code: ["engineering", "编程开发", "Code", /\b(?:code|coding|programming|developer|typescript|python)\b|编程|代码|开发/i],
  database: ["engineering", "数据存储", "Database", /\b(?:sql|database|warehouse|etl)\b|数据库|数仓|数据存储/i],
  workflow: ["engineering", "流程自动化", "Workflow", /\b(?:automation|workflow|pipeline)\b|流程|自动化|流水线/i],
  image: ["engineering", "图像设计", "Image and design", /\b(?:image|photo|illustration|design)\b|图像|图片|视觉设计|插图/i],
  folder: ["documents", "文件整理", "File organization", /\b(?:office|directory|folder|archive)\b|文件整理|目录|归档/i],
  note: ["documents", "笔记 Markdown", "Markdown notes", /\b(?:markdown|notes?)\b|笔记|备忘/i],
  contract: ["documents", "合同协议", "Contract", /\b(?:contract|agreement)\b|合同|协议/i],
  translate: ["documents", "翻译校对", "Translation", /\b(?:translation|translate|proofreading)\b|翻译|校对/i],
  template: ["documents", "表单模板", "Template", /\b(?:template|form)\b|模板|表单/i],
  print: ["documents", "打印排版", "Print and layout", /\b(?:print|typesetting)\b|打印|排版/i],
  filter: ["analysis", "数据筛选", "Filtering", /\b(?:filter|cleansing|deduplicate)\b|筛选|去重|清洗/i],
  compare: ["analysis", "差异对比", "Comparison", /\b(?:comparison|compare|diff)\b|对比|比对|差异/i],
  trend: ["analysis", "趋势研判", "Trends", /\b(?:trend|forecast|prediction)\b|趋势|预测|研判/i],
  report: ["analysis", "报告摘要", "Reporting", /\b(?:report|briefing|summary)\b|摘要|报告|简报/i],
  target: ["teamwork", "目标与 OKR", "Goals and OKRs", /\b(?:okr|goal|objective)\b|目标/i],
  tasks: ["teamwork", "任务与待办", "Tasks", /\b(?:task|todo|backlog)\b|任务|待办/i],
  training: ["teamwork", "培训与学习", "Training", /\b(?:training|learning|education)\b|培训|学习|课程/i],
  approval: ["teamwork", "审批与签核", "Approval", /\b(?:approval|signoff)\b|审批|签核/i],
  terminal: ["engineering", "命令与终端", "Terminal", /\b(?:cli|terminal|shell)\b|终端|命令行/i],
  test: ["engineering", "测试与调试", "Testing", /\b(?:test|testing|debug|qa)\b|测试|调试/i],
  architecture: ["engineering", "系统架构", "Architecture", /\b(?:architecture|topology)\b|架构|拓扑/i],
  package: ["engineering", "打包与交付", "Packaging", /\b(?:packaging|package|delivery|release)\b|打包|交付|发布/i],
  skill: ["engineering", "通用技能", "General skill"],
  attachment: ["documents", "附件材料", "Attachments", /\b(?:attachment|appendix)\b|附件|附录/i],
  scan: ["documents", "扫描与识别", "Scanning and OCR", /\b(?:scan|ocr)\b|扫描|文字识别/i],
  receipt: ["documents", "单据整理", "Receipts", /\b(?:receipt|voucher)\b|单据|凭证/i],
  review: ["documents", "文档审阅", "Document review", /\b(?:document-review|annotation)\b|审阅|批注/i],
  merge: ["documents", "合并与拆分", "Merge and split", /\b(?:merge|split)\b|合并|拆分/i],
  signature: ["documents", "签名与盖章", "Signature", /\b(?:signature|stamp)\b|签名|盖章/i],
  pivot: ["analysis", "透视与汇总", "Pivot and aggregation", /\b(?:pivot|aggregation)\b|透视|汇总/i],
  metrics: ["analysis", "指标监测", "Metrics", /\b(?:metrics|kpi)\b|指标|监测/i],
  funnel: ["analysis", "漏斗分析", "Funnel", /\bfunnel\b|漏斗/i],
  survey: ["analysis", "问卷与采集", "Survey", /\b(?:survey|questionnaire)\b|问卷|采集/i],
  forecast: ["analysis", "情景模拟", "Scenario modelling", /\b(?:scenario|simulation)\b|情景|模拟/i],
  "audit-trail": ["analysis", "操作记录", "Audit trail", /\b(?:audit-trail|activity-log)\b|操作记录|日志分析/i],
  benchmark: ["analysis", "基准评估", "Benchmark", /\bbenchmark\b|基准|对标/i],
  quality: ["analysis", "数据质量", "Data quality", /\b(?:data-quality|quality-control)\b|数据质量|质检/i],
  interview: ["teamwork", "面试与评估", "Interview", /\binterview\b|面试/i],
  onboarding: ["teamwork", "入职引导", "Onboarding", /\bonboarding\b|入职/i],
  handover: ["teamwork", "交接与移交", "Handover", /\bhandover\b|交接|移交/i],
  feedback: ["teamwork", "意见反馈", "Feedback", /\bfeedback\b|反馈|意见收集/i],
  roster: ["teamwork", "排班与值守", "Roster", /\b(?:roster|shift)\b|排班|值守/i],
  milestones: ["teamwork", "里程碑", "Milestones", /\bmilestones?\b|里程碑/i],
  integration: ["engineering", "系统集成", "Integration", /\bintegration\b|集成|接口联调/i],
  backup: ["engineering", "备份与恢复", "Backup and recovery", /\b(?:backup|restore)\b|备份|恢复/i],
  api: ["engineering", "接口与协议", "API and protocols", /\b(?:api|protocol)\b|接口|协议检查/i],
  settings: ["engineering", "配置维护", "Configuration", /\b(?:configuration|settings)\b|配置|参数维护/i],
  procurement: ["business", "采购与招标", "Procurement", /\b(?:procurement|tender|purchasing)\b|采购|招标/i],
  inventory: ["business", "库存与物流", "Inventory", /\b(?:inventory|logistics)\b|库存|物流/i],
  accounting: ["business", "账务与对账", "Accounting", /\b(?:ledger|reconciliation)\b|对账|账务/i],
  invoice: ["business", "发票与报销", "Invoices and expenses", /\b(?:invoice|expenses?)\b|发票|报销/i],
  "data-privacy": ["governance", "数据隐私", "Data privacy", /\b(?:privacy|redaction)\b|隐私|脱敏/i],
  records: ["governance", "档案管理", "Records", /\b(?:records|retention)\b|档案|留存/i],
  controls: ["governance", "控制与权限", "Controls and access", /\b(?:controls?|permission)\b|内控|权限/i],
  "policy-check": ["governance", "制度核验", "Policy verification", /\b(?:policy-check|assurance)\b|制度核验|制度检查/i],
} as const satisfies Record<string, readonly [keyof typeof iconGroups, string, string, RegExp?]>;

export type SkillIconId = keyof typeof skillIcons;

export function isSkillIconId(value: unknown): value is SkillIconId {
  return typeof value === "string" && Object.hasOwn(skillIcons, value);
}

export function findSkillIcons(query: string): SkillIconId[] {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  return Object.keys(skillIcons).filter(isSkillIconId).filter(id => {
    if (terms.length === 0) return true;
    const [group, chinese, english, aliases] = skillIcons[id];
    const searchable = [id, chinese, english, ...iconGroups[group]].join(" ").toLocaleLowerCase();
    return terms.every(term => searchable.includes(term) || aliases?.test(term));
  });
}

export function inferSkillIcon(...texts: (string | undefined)[]): SkillIconId {
  for (const value of texts) {
    if (!value) continue;
    const words = value.replace(/_/g, " ");
    for (const [id, entry] of Object.entries(skillIcons)) {
      const pattern = entry[3];
      if (pattern?.test(words) && isSkillIconId(id)) return id;
    }
  }
  return "skill";
}

export function readSkillIcon(value: unknown): SkillIconId | undefined {
  if (typeof value !== "string") return;
  const match = /^(?:"([a-z0-9-]+)"|'([a-z0-9-]+)'|([a-z0-9-]+))(?:[ \t]+#.*)?$/.exec(value.trim());
  const id = match && (match[1] || match[2] || match[3]);
  return isSkillIconId(id) ? id : undefined;
}

export function readCustomSkillIcon(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > maxPngBytes * 4 / 3 + pngPrefix.length) return;
  const match = /^png-([\w-]+)$/.exec(value);
  if (!match) return;
  try {
    const data = atob(match[1].replace(/-/g, "+").replace(/_/g, "/"));
    if (data.length < 57 || data.length > maxPngBytes ||
        !data.startsWith("\x89PNG\r\n\x1a\n\0\0\0\x0dIHDR")) return;
    const getWord = (offset: number) => (data.charCodeAt(offset) << 24 | data.charCodeAt(offset + 1) << 16 |
      data.charCodeAt(offset + 2) << 8 | data.charCodeAt(offset + 3)) >>> 0;
    const width = getWord(16);
    const height = getWord(20);
    if (width < 1 || height < 1 || width > CUSTOM_ICON_SIZE || height > CUSTOM_ICON_SIZE) return;
    let hasImage = false;
    for (let offset = 8; offset + 12 <= data.length;) {
      const length = getWord(offset);
      const chunk = data.slice(offset + 4, offset + 8);
      offset += length + 12;
      if (offset > data.length) return;
      if (chunk === "IDAT") hasImage = true;
      if (chunk === "IEND") return hasImage && length === 0 && offset === data.length ? value : undefined;
    }
  } catch {
    return;
  }
}

export function customSkillIconUrl(value: string): string {
  const base64 = value.slice(pngPrefix.length).replace(/-/g, "+").replace(/_/g, "/");
  return "data:image/png;base64," + base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
}

/** Change only the reserved scalar and preserve the document's original line endings. */
export function updateSkillIconField(document: string, icon: string | undefined): string | null {
  const opening = /^\uFEFF?---[ \t]*(\r?\n)/.exec(document);
  if (!opening) return null;
  const rest = document.slice(opening[0].length);
  const closing = /^---[ \t]*(?=\r?$)/m.exec(rest);
  if (!closing) return null;
  const frontmatter = rest.slice(0, closing.index);
  const fields = Array.from(frontmatter.matchAll(/^(?:zhixun-icon|"zhixun-icon"|'zhixun-icon')[ \t]*:([^\r\n]*)(\r?\n)/gm));
  const line = icon ? SKILL_ICON_FIELD + ": " + icon : "";
  const newline = opening[1];
  let updated = frontmatter;
  if (fields.length > 1) return null;
  if (fields.length === 1) {
    const field = fields[0];
    const oldValue = /^[ \t]*(?:"[\w-]+"|'[\w-]+'|[\w-]+)?[ \t]*(#[^\r\n]*)?$/.exec(field[1]);
    const after = frontmatter.slice(field.index + field[0].length);
    if (!oldValue || /^(?:[ \t]*(?:#[^\r\n]*)?\r?\n)*[ \t]+[^#\s]/.test(after)) return null;
    const comment = oldValue[1] || "";
    const replacement = [line, comment].filter(Boolean).join(" ");
    updated = frontmatter.slice(0, field.index) + (replacement ? replacement + field[2] : "") + after;
  } else if (line) {
    updated += line + newline;
  }
  return opening[0] + updated + rest.slice(closing.index);
}
