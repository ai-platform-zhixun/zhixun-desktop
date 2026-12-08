import { createElement as h, useEffect, useRef, useState } from "react";
import { Input, SegmentedTabs } from "@deepseek-ai/dsh-client-ui-primitives";
import type { ManagerSnapshot, Translate } from "./client-types.js";
import { SkillFileIcon, skillIconCss } from "./skill-icon-picker.js";
import { inferSkillIcon } from "./skill-icons.js";
import { SkillSwitch, skillSwitchCss } from "./skill-switch.js";
import type { RootView, SkillView } from "./types.js";

const catalogCss = `
.dssm-main-panel>.zx-skill-catalog{max-width:1280px}
.zx-skill-catalog{width:100%;color:var(--dsw-alias-label-primary);min-width:0;container-type:inline-size}
.zx-skill-header{display:flex;justify-content:space-between;align-items:center;gap:12px 24px;flex-wrap:wrap;border-bottom:1px solid var(--dsw-alias-border-l2);padding-bottom:12px}
.zx-skill-header-main{display:flex;align-items:center;gap:12px 22px;flex-wrap:wrap;min-width:0}
.zx-skill-header h1{font-size:25px;line-height:1.24;font-weight:640;letter-spacing:.01em;margin:0}
.zx-skill-search{width:min(100%,292px)}
.zx-skill-header [role=tablist]{width:auto;min-width:0}
.zx-skill-filters{display:flex;flex-wrap:wrap;gap:4px 8px;margin:12px 0 18px;color:var(--dsw-alias-label-secondary)}
.zx-skill-filters button{padding:6px 11px;border:0;border-radius:6px;background:none;color:inherit;font:inherit;font-size:13px;cursor:pointer}
.zx-skill-filters button:hover,.zx-skill-filters button[aria-pressed=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.zx-skill-filters button[aria-pressed=true]{box-shadow:inset 0 -2px var(--dsw-alias-brand-primary);font-weight:620}
.zx-skill-groups{display:flex;flex-direction:column;gap:25px}
.zx-skill-header+.zx-skill-groups{padding-top:16px}
.zx-skill-group{container-type:inline-size}
.zx-skill-group h2{display:flex;align-items:baseline;gap:10px;font-size:15px;line-height:22px;font-weight:610;margin:0 0 13px}
.zx-skill-group h2 span{font-size:12px;font-weight:400;color:var(--dsw-alias-label-secondary)}
.zx-skill-category+.zx-skill-category{margin-top:15px}
.zx-skill-category h3{margin:0 0 4px;font-size:14px;line-height:21px;font-weight:600;color:var(--dsw-alias-label-primary)}
.zx-skill-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 12px}
.zx-skill-card{min-width:0;display:flex;align-items:center;border-radius:9px}
.zx-skill-card:hover,.zx-skill-card:focus-within{background:var(--dsw-alias-interactive-bg-hover)}
.zx-skill-card .zx-skill-entry{display:flex;align-items:center;flex:1;min-width:0;min-height:60px;gap:10px;padding:7px 8px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}
.zx-skill-entry:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.zx-skill-card .zx-skill-glyph{--zx-icon-size:36px;--zx-icon-radius:9px}
.zx-skill-copy{display:flex;flex:1;min-width:0;flex-direction:column;gap:2px}
.zx-skill-card .zx-skill-title{font-size:14px;line-height:20px;font-weight:620;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zx-skill-entry:hover .zx-skill-title{text-decoration:underline;text-underline-offset:3px}
.zx-skill-description{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zx-skill-state{font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary)}
.zx-skill-controls{flex:none;padding-inline-end:8px;display:flex;align-items:center}
.zx-skill-feedback{min-height:64px;display:flex;align-items:center;justify-content:center;padding:14px;color:var(--dsw-alias-label-secondary);font-size:13px}
.zx-skill-feedback[role=alert]{justify-content:flex-start;color:var(--dsw-alias-state-error-primary);min-height:0;padding:0 0 12px}
@container (max-width:900px){.zx-skill-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container (max-width:520px){.zx-skill-grid{grid-template-columns:minmax(0,1fr)}}
@container (max-width:500px){.zx-skill-header{align-items:stretch;flex-direction:column}.zx-skill-search{width:100%}}
`;

const generalKey = "zhixun-general";
const personalKey = "zhixun-personal";
const builtinCategories = [
  { id: "office-management", skills: [
    "meeting-notes", "material-check", "weekly-review", "evidence-evaluation", "work-plan-milestones",
    "team-communication", "policy-process-draft",
  ] },
  { id: "documents", skills: [
    "office", "office-docx", "office-pptx", "executive-brief", "document-delivery-check",
    "batch-document-conversion", "structured-data-delivery", "offline-html-delivery",
  ] },
  { id: "data", skills: [
    "office-xlsx", "table-reconciliation", "data-summary-charts", "data-quality-check",
    "table-clean-merge", "metric-delta-analysis", "synthetic-test-data",
  ] },
] as const;
const categoryByBuiltinSkill = new Map<string, string>(builtinCategories.flatMap(({ id, skills }) => skills.map(name => [name, id])));
const tabs = ["all", "general", "personal"] as const;
type CatalogTab = typeof tabs[number];

interface CatalogProps {
  t: Translate;
  fetchLibrary: (signal: AbortSignal) => Promise<ManagerSnapshot>;
  setEnabled: (root: string, name: string, enabled: boolean) => Promise<unknown>;
  subscribe: (listener: () => void) => () => void;
  translateError: (reason: unknown) => string;
  onOpen: (root: RootView, skill: SkillView) => void;
}

export function skillDisplay(root: RootView, skill: SkillView, t: Translate) {
  const builtinCategory = root.key === generalKey ? categoryByBuiltinSkill.get(skill.name) : undefined;
  const builtin = builtinCategory !== undefined;
  const title = builtin ? t("catalog.title." + skill.name) : skill.declaredName || skill.name;
  const description = skill.customNote || (builtin ? t("catalog.description." + skill.name) : skill.description);
  const category = builtinCategory ? t("catalog.category." + builtinCategory) : root.categories?.find(item => item.id === skill.categoryId)?.name;
  return { title, description, category,
    icon: skill.icon || inferSkillIcon(skill.name, skill.declaredName, skill.description, category) };
}

export function groupSkillRows<Row extends { skill: SkillView }>(root: RootView, rows: readonly Row[], t: Translate) {
  const general = root.key === generalKey;
  const definitions = general ? builtinCategories.map(({ id }) => ({ id, name: t("catalog.category." + id) })) : root.categories ?? [];
  const groups = new Map(definitions.map(({ id, name }) => [id, { id, name, rows: [] as Row[] }]));
  const uncategorized = {
    id: "",
    name: general ? t("catalog.category.other") : definitions.length ? t("category.uncategorized") : "",
    rows: [] as Row[],
  };
  for (const row of rows) {
    const id = general ? categoryByBuiltinSkill.get(row.skill.name) : row.skill.categoryId;
    (groups.get(id ?? "") ?? uncategorized).rows.push(row);
  }
  return [...groups.values(), uncategorized].filter(group => group.rows.length > 0);
}

export function SkillCatalog({ t, fetchLibrary, setEnabled, subscribe, translateError, onOpen }: CatalogProps) {
  const [tab, setTab] = useState<CatalogTab>("all");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [roots, setRoots] = useState<RootView[] | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    let current: AbortController | undefined;
    const reload = () => {
      current?.abort();
      const request = new AbortController();
      current = request;
      fetchLibrary(request.signal).then(data => {
        if (!request.signal.aborted) setRoots(data.roots);
      }).catch(reason => {
        if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason));
      });
    };
    const release = subscribe(reload);
    reload();
    return () => {
      current?.abort();
      release();
    };
  }, [fetchLibrary, subscribe]);

  async function toggle(root: RootView, skill: SkillView) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      await setEnabled(root.key, skill.name, skill.enabled !== true);
    } catch (reason) {
      setError(translateError(reason));
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  function renderCard(root: RootView, { skill, title, description, icon }: ReturnType<typeof skillDisplay> & { skill: SkillView }) {
    const enabled = skill.enabled === true;
    const invalid = skill.loadable === false || !skill.invocationPolicyValid || !!skill.shadowedBy;
    const status = invalid ? "status.invalid" : skill.userInvocable && !skill.modelInvocable ? "invocation.manualOnly" : null;
    return h("article", { key: skill.name, className: "zx-skill-card", "data-skill-name": skill.name },
      h("button", { type: "button", className: "zx-skill-entry", "aria-label": title, "aria-haspopup": "dialog",
        title: title === skill.name ? title : title + " · " + skill.name, onClick: () => onOpen(root, skill) },
        h(SkillFileIcon, { kind: icon, custom: skill.customIcon }),
        h("span", { className: "zx-skill-copy" },
          h("span", { className: "zx-skill-title" }, title),
          h("span", { className: "zx-skill-description", title: description }, description || t("note.missing")),
          status ? h("span", { className: "zx-skill-state" }, t(status)) : null)),
      h("div", { className: "zx-skill-controls" },
        h(SkillSwitch, { on: enabled, label: t("skill.toggle") + " " + skill.name,
          disabled: pending || (!enabled && invalid) || root.enabled === false,
          onClick: () => { void toggle(root, skill); } })));
  }

  const term = query.trim().toLocaleLowerCase();
  const groups = (roots || []).flatMap(root => {
    if (root.key !== generalKey && root.key !== personalKey) return [];
    if (tab !== "all" && root.key !== (tab === "general" ? generalKey : personalKey)) return [];
    const items = root.skills.map(skill => ({ skill, ...skillDisplay(root, skill, t) }));
    return items.length ? [{ root, categories: groupSkillRows(root, items, t) }] : [];
  });
  const filterRoot = tab === "personal" ? personalKey : generalKey;
  const filterOptions = groups.find(group => group.root.key === filterRoot)?.categories.filter(group => group.name) ?? [];
  const activeFilter = filterOptions.some(group => group.id === categoryFilter) ? categoryFilter : null;
  const visible = groups.flatMap(({ root, categories }) => {
    if (activeFilter !== null && root.key !== filterRoot) return [];
    const matches = categories.flatMap(category => {
      if (activeFilter !== null && category.id !== activeFilter) return [];
      const rows = category.rows.filter(item => !term || [item.skill.name, item.title, item.description, category.name]
        .some(value => value.toLocaleLowerCase().includes(term)));
      return rows.length ? [{ ...category, rows }] : [];
    });
    return matches.length ? [{ root, categories: matches }] : [];
  });
  const librarySections = visible.map(({ root, categories }) => {
    const label = t(root.key === generalKey ? "scope.user" : "scope.personal");
    const count = categories.reduce((total, category) => total + category.rows.length, 0);
    const countLabel = root.key === generalKey && !term && activeFilter === null ? "catalog.bundledCount" : "catalog.count";
    const categorySections = categories.map(group => h("div", { key: group.id, className: "zx-skill-category" },
      group.name ? h("h3", null, group.name) : null,
      h("div", { className: "zx-skill-grid" }, group.rows.map(item => renderCard(root, item)))));
    return h("section", { key: root.key, className: "zx-skill-group", "aria-label": label },
      h("h2", null, label, h("span", null, t(countLabel, { count }))),
      categorySections);
  });

  return h("section", { className: "zx-skill-catalog", "aria-label": t("title") },
    h("style", null, catalogCss, skillIconCss, skillSwitchCss),
    h("header", { className: "zx-skill-header" },
      h("div", { className: "zx-skill-header-main" },
        h("h1", null, t("title")),
        h(SegmentedTabs, { label: t("scope.label"), value: tab,
          onChange: value => { setTab(value as CatalogTab); setCategoryFilter(null); },
          items: tabs.map(value => ({ value, label: t("catalog.tab." + value), id: "zx-skill-tab-" + value, panelId: "zx-skill-results" })) })),
      h(Input, { className: "zx-skill-search", value: query, type: "search",
        placeholder: t("catalog.search"), "aria-label": t("catalog.search"), onChange: event => setQuery(event.target.value) })),
    filterOptions.length > 1 ? h("div", { className: "zx-skill-filters", role: "group", "aria-label": t("catalog.category.label") },
      [{ id: null, name: t("catalog.category.all") }, ...filterOptions].map(({ id, name }) =>
        h("button", { key: id ?? "all-categories", type: "button", "aria-pressed": id === activeFilter, onClick: () => setCategoryFilter(id) }, name))) : null,
    error ? h("div", { className: "zx-skill-feedback", role: "alert" }, error) : null,
    h("div", { id: "zx-skill-results", className: "zx-skill-groups", role: "tabpanel", "aria-labelledby": "zx-skill-tab-" + tab }, librarySections),
    !visible.length && !error ? h("p", { className: "zx-skill-feedback" }, t(!roots ? "loading" : term ? "empty.search" : "catalog.empty")) : null);
}
