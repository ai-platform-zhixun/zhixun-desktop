import { createElement as h, useId, useState } from "react";
import { Button, SegmentedTabs } from "@deepseek-ai/dsh-client-ui-primitives";
import type { SkillInspection, Translate } from "./client-types.js";
import type { Diagnostic } from "./types.js";
import { SkillFileIcon, skillIconCss } from "./skill-icon-picker.js";
import { inferSkillIcon, type SkillIconId } from "./skill-icons.js";
import { SkillSwitch, skillSwitchCss } from "./skill-switch.js";

export interface InspectionItem {
  root: string;
  name: string;
  title: string;
  description?: string;
  icon?: SkillIconId;
  customIcon?: string;
  external?: boolean;
  install?: () => Promise<unknown>;
  uninstall?: () => Promise<unknown>;
  status?: { on: boolean; locked: boolean; setEnabled: (value: boolean) => Promise<unknown> };
  iconEditor?: { value: string; inferred: SkillIconId; save: (value: string) => Promise<unknown> };
}

export type InspectionTab = "content" | "validation";

const css = `
.zx-inspection{display:grid;gap:16px;color:var(--dsw-alias-label-primary);min-width:0}
.zx-inspection-intro{display:flex;align-items:flex-start;gap:13px}
.zx-inspection-intro .zx-skill-glyph{--zx-icon-size:40px;--zx-icon-radius:10px}
.zx-inspection-intro code{font-size:12px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.zx-inspection-summary{min-width:0;flex:1}
.zx-inspection-switch{margin-inline-start:auto;display:flex;align-items:center;gap:8px;font-size:12px;white-space:nowrap}
.zx-inspection-intro p{margin:4px 0 0;font-size:13px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.zx-inspection-tabs{border-bottom:1px solid var(--dsw-alias-border-l2);padding-bottom:8px}
.zx-inspection-doc{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;overflow:hidden}
.zx-inspection-docbar{display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid var(--dsw-alias-border-l2);padding:7px 10px;color:var(--dsw-alias-label-secondary);font:12px ui-monospace,monospace}
.zx-inspection-docbar div{display:flex;gap:6px}
.zx-inspection-document{margin:0;max-height:min(48vh,510px);overflow:auto;box-sizing:border-box;padding:16px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;line-height:1.65;font-family:inherit}
.zx-inspection-document[data-raw=true]{font-family:ui-monospace,monospace;font-size:12px}
.zx-inspection-path{overflow-wrap:anywhere;color:var(--dsw-alias-label-secondary);font:12px/1.5 ui-monospace,monospace;margin-top:9px}
.zx-inspection-files{margin-top:12px;font-size:13px}
.zx-inspection-files summary{cursor:pointer}
.zx-inspection-files ul{max-height:140px;overflow:auto;overflow-wrap:anywhere;padding-inline-start:24px}
.zx-inspection-status{font-size:14px;font-weight:620;margin:0 0 10px}
.zx-inspection-checks,.zx-inspection-policy{width:100%;border-collapse:collapse;font-size:13px;text-align:start;margin-bottom:12px}
.zx-inspection-checks th,.zx-inspection-policy th{font-weight:500;text-align:start}
.zx-inspection-checks th,.zx-inspection-checks td,.zx-inspection-policy th,.zx-inspection-policy td{padding:8px;border-bottom:1px solid var(--dsw-alias-border-l2)}
.zx-inspection-policy thead{color:var(--dsw-alias-label-secondary)}
.zx-inspection[data-valid=false] .zx-inspection-status,.zx-inspection-checks [data-pass=false]{color:var(--dsw-alias-state-error-primary)}
`;

export function SkillInspectionView({ t, item, inspection, initial, formatDiagnostic, toggleStatus, working }: {
  t: Translate;
  item: InspectionItem;
  inspection: SkillInspection;
  initial: InspectionTab;
  formatDiagnostic: (issue: Diagnostic) => string;
  toggleStatus?: () => void;
  working?: boolean;
}) {
  const [tab, setTab] = useState<InspectionTab>(initial);
  const [raw, setRaw] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const id = useId();
  const { detail, validation } = inspection;
  const effective = validation.effectiveInvocation;
  const value = raw ? detail.document : detail.body;
  const declared = validation.declaredInvocation;
  const tokenNote = !validation.checks.invocation || !declared.modelInvocable && !declared.userInvocable ? "token.note.blocked"
    : validation.inLibrary && !validation.active ? "token.note.disabled"
      : !declared.modelInvocable ? "token.note.manualOnly" : "token.note";
  const policy = (allowed: boolean) => t(allowed ? "validation.allowed" : "validation.denied");
  const documentView = h("div", null,
    h("div", { className: "zx-inspection-doc" },
      h("div", { className: "zx-inspection-docbar" }, "SKILL.md",
        h("div", null,
          h(Button, { variant: "outline", size: "sm", onClick: () => { setCopyStatus(""); setRaw(!raw); } }, t(raw ? "inspect.body" : "inspect.raw")),
          h(Button, { variant: "outline", size: "sm", onClick: async () => {
            try { await navigator.clipboard.writeText(value); setCopyStatus(t("detail.copied")); }
            catch { setCopyStatus(t("detail.copyFailed")); }
          } }, t("inspect.copy")))),
      h("pre", { className: "zx-inspection-document", "data-raw": raw, "aria-label": t(raw ? "inspect.rawLabel" : "inspect.body") }, value)),
    copyStatus ? h("div", { role: "status", className: "zx-inspection-path" }, copyStatus) : null,
    h("div", { className: "zx-inspection-path" }, detail.path),
    validation.files.length ? h("details", { className: "zx-inspection-files" },
      h("summary", null, t("inspect.files") + " · " + validation.files.length + (validation.filesTruncated ? "+" : "")),
      h("ul", null, validation.files.map(path => h("li", { key: path }, path)))) : null);
  const validationView = h("div", null,
    h("p", { className: "zx-inspection-status", role: "status" }, t(validation.valid ? "validation.pass" : "validation.fail")),
    h("table", { className: "zx-inspection-checks", "aria-label": t("validation.title") },
      h("tbody", null, (["structure", "files", "invocation"] as const).map(check => h("tr", { key: check },
        h("th", { scope: "row" }, t("inspect.check." + check)),
        h("td", { "data-pass": validation.checks[check] }, t(validation.checks[check] ? "inspect.pass" : "inspect.fail")))))),
    validation.diagnostics.map((issue, index) => h("p", { key: index, className: "dssm-diag" }, formatDiagnostic(issue))),
    h("table", { className: "zx-inspection-policy", "aria-label": t("detail.invocation") },
      h("thead", null, h("tr", null, h("th", { scope: "col" }, t("detail.invocation")), h("th", { scope: "col" }, t("inspect.declared")),
        validation.inLibrary ? h("th", { scope: "col" }, t("inspect.effective")) : null)),
      h("tbody", null, (["modelInvocable", "userInvocable"] as const).map((kind, index) => h("tr", { key: kind },
        h("th", { scope: "row" }, t(index ? "validation.manual" : "validation.model")),
        h("td", null, validation.checks.invocation ? policy(validation.declaredInvocation[kind]) : t("inspect.fail")),
        validation.inLibrary ? h("td", null, policy(effective?.[kind] === true)) : null)))),
    h("p", { className: "dssm-help" }, t(!validation.inLibrary ? "inspect.external" : validation.active ? "validation.ready" : "validation.unavailable")),
    h("p", { className: "dssm-help" }, t("token.detailLine", {
      description: detail.descriptionTokens.toLocaleString(t("format.locale")),
      body: detail.bodyTokens.toLocaleString(t("format.locale")),
    }), " · ", t(tokenNote)));

  return h("div", { className: "zx-inspection", "data-valid": validation.valid },
    h("style", null, css, skillIconCss, skillSwitchCss),
    h("div", { className: "zx-inspection-intro" },
      h(SkillFileIcon, { kind: item.icon || inferSkillIcon(item.name, item.title, item.description), custom: item.customIcon }),
      h("div", { className: "zx-inspection-summary" },
        item.title !== item.name ? h("code", null, item.name) : null,
        h("p", null, item.description || detail.description)),
      item.status && toggleStatus ? h("div", { className: "zx-inspection-switch" },
        h("span", null, t("skill.status")),
        h(SkillSwitch, { on: item.status.on, label: t("skill.toggle") + " " + item.name,
          disabled: working || item.status.locked || (!item.status.on && !validation.valid), onClick: toggleStatus })) : null),
    h("nav", { className: "zx-inspection-tabs" },
      h(SegmentedTabs, { label: t("detail.title"), value: tab, onChange: value => setTab(value as InspectionTab),
        items: (["content", "validation"] as const).map(value => ({
          label: t("inspect." + value), value, id: id + value, panelId: id + "panel",
        })) })),
    h("div", { id: id + "panel", role: "tabpanel", "aria-labelledby": id + tab }, tab === "content" ? documentView : validationView));
}
