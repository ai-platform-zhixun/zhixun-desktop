import { createElement as h, useEffect, useId, useRef, useState } from "react";
import type { Translate } from "./client-types.js";
import { CUSTOM_ICON_SIZE, customSkillIconUrl, findSkillIcons, iconGroups, inferSkillIcon, isSkillIconId, readCustomSkillIcon, skillIcons, type SkillIconId } from "./skill-icons.js";

const iconPaths: Record<SkillIconId, string> = {
  word: "M6 3H14L18 7V21H6Z M14 3V7H18 M8.5 11L10 16L12 12.5L14 16L15.5 11",
  ppt: "M3 4H21V16H3Z M8 21L12 16L16 21 M11 7V13L16 10Z",
  excel: "M4 5H20V19H4Z M4 10H20 M4 14.5H20 M10 5V19 M15.5 5V19",
  pdf: "M6 3H14L18 7V21H6Z M14 3V7H18 M8 16L10.5 11L12.5 16 M9 14H11.5 M14 12H16 M14 12V16",
  pen: "M5 16L14.5 6.5L17.5 9.5L8 19L4 20Z M13 8L15 6A2.12 2.12 0 0 1 18 9L16 11 M12 20H20",
  book: "M12 6C9 4 6 4 3 5V18C6 17 9 17 12 19C15 17 18 17 21 18V5C18 4 15 4 12 6Z M12 6V19",
  checklist: "M9 5H5V21H19V5H15 M9 3H15V7H9Z M8 12L9.5 13.5L12 11 M14 12H16 M8 17L9.5 18.5L12 16 M14 17H16",
  chart: "M4 4V20H21 M8 16V12 M12 16V8 M16 16V11 M20 16V5",
  calculator: "M6 3H18V21H6Z M8.5 6H15.5V10H8.5Z M9 13H9.5 M14.5 13H15 M9 17H9.5 M14.5 17H15",
  search: "M15.5 15.5L20.5 20.5 M17 10.5A6.5 6.5 0 1 1 4 10.5A6.5 6.5 0 0 1 17 10.5Z",
  shield: "M12 3L19 6V11C19 16 16 19 12 21C8 19 5 16 5 11V6Z M9 12L11 14L15 10",
  scales: "M12 4V20 M7 20H17 M4 8H20 M6.5 8L3 15H10Z M17.5 8L14 15H21Z",
  meeting: "M4 5H16V13H9L5 16V13H4Z M18 9H21V17H20V20L16 17H12V15",
  calendar: "M4 6H20V20H4Z M4 10H20 M8 4V8 M16 4V8 M8 14H9 M12 14H13 M16 14H17 M8 17H9 M12 17H13",
  people: "M14.5 8A3 3 0 1 1 8.5 8A3 3 0 1 1 14.5 8Z M5 20V18A4 4 0 0 1 9 14H14A4 4 0 0 1 18 18V20 M17.5 6A3 3 0 0 1 17.5 11 M19 15A3 3 0 0 1 21 18V19",
  mail: "M3 6H21V18H3Z M3 7L12 13L21 7",
  branch: "M8 8V16 M10 6A2 2 0 1 1 6 6A2 2 0 1 1 10 6Z M10 18A2 2 0 1 1 6 18A2 2 0 1 1 10 18Z M19 6A2 2 0 1 1 15 6A2 2 0 1 1 19 6Z M17 8V9A4 4 0 0 1 13 13H8",
  code: "M8 7L3 12L8 17 M16 7L21 12L16 17 M14 5L10 19",
  database: "M19 7A7 3 0 1 1 5 7A7 3 0 1 1 19 7Z M5 7V17A7 3 0 0 0 19 17V7 M5 12A7 3 0 0 0 19 12",
  workflow: "M9 3H15V8H9Z M3 16H9V21H3Z M15 16H21V21H15Z M12 8V12H6V16 M12 12H18V16",
  image: "M3 4H21V20H3Z M3 17L8 12L12 15L15 12L21 17 M15 8A1.5 1.5 0 1 1 12 8A1.5 1.5 0 1 1 15 8Z",
  folder: "M3 6H9L11 8H21V19H3Z M3 11H21",
  note: "M5 4H17L20 7V20H5Z M17 4V7H20 M8 11H16 M8 15H14",
  contract: "M5 3H19V21H5Z M8 7H16 M8 10H16 M8 13H13 M8 17L10 15L12 17H16",
  translate: "M3 6H13 M8 3V6 M5 9C6 12 8 14 11 16 M11 7C11 12 7 15 3 17 M13 20L17 10L21 20 M14.5 17H19.5",
  template: "M4 4H20V20H4Z M4 9H20 M9 9V20 M12 13H17 M12 16H17",
  print: "M7 8V3H17V8 M7 16H4V8H20V16H17 M7 13H17V21H7Z M8 11H9",
  filter: "M4 5H20L14 12V18L10 20V12Z M9 8H15",
  compare: "M11 3V21 M3 7H8 M3 12H8 M3 17H8 M14 7H21 M14 12H18 M14 17H21",
  trend: "M4 4V20H21 M7 16L11 12L14 14L20 7 M16 7H20V11",
  report: "M6 3H14L18 7V21H6Z M14 3V7H18 M9 16V13 M12 16V10 M15 16V12",
  target: "M20 10V12A8 8 0 1 1 12 4H14 M16 12A4 4 0 1 1 12 8 M12 12L20 4 M16 4H20V8",
  tasks: "M4 5H10V11H4Z M4 14H10V20H4Z M13 8H20 M13 17H20 M5.5 16.5L7 18L9 15.5",
  training: "M3 9L12 4L21 9L12 14Z M6 11V16L12 19L18 16V11 M21 9V15",
  approval: "M6 16H18L20 20H4Z M9 16V12L10 9A3 3 0 1 1 14 9L15 12V16 M9 20H15",
  terminal: "M3 5H21V19H3Z M7 9L10 12L7 15 M13 15H17",
  test: "M9 3H15 M10 3V10L5 18L6 20H18L19 18L14 10V3 M8 15H16",
  architecture: "M9 3H15V8H9Z M12 8V12 M4 12H20 M4 12V16 M12 12V16 M20 12V16 M2 16H6V21H2Z M10 16H14V21H10Z M18 16H22V21H18Z",
  package: "M4 7L12 3L20 7V17L12 21L4 17Z M4 7L12 11L20 7 M12 11V21 M8 5L16 9",
  skill: "M12 3L21 8L12 13L3 8Z M3 12L12 17L21 12 M3 16L12 21L21 16",
  attachment: "M9 13L15 7A3 3 0 0 1 19 11L10 20A4 4 0 0 1 4 14L13 5A2 2 0 0 1 16 8L8 16",
  scan: "M3 8V3H8 M16 3H21V8 M21 16V21H16 M8 21H3V16 M6 12H18 M8 8H16 M8 16H16",
  receipt: "M5 3L8 5L12 3L16 5L19 3V21L16 19L12 21L8 19L5 21Z M8 9H16 M8 13H16 M8 17H12",
  review: "M5 3H14L19 8V12 M5 3V21H13 M14 3V8H19 M8 10H13 M8 14H11 M13 17L16 20L21 14",
  merge: "M4 5H8L12 10H20 M4 19H8L12 14V10 M17 7L20 10L17 13",
  signature: "M4 17L14 7L17 10L8 19H4Z M15 6L17 4L20 7L18 9 M11 19C13 17 14 19 16 19H21",
  pivot: "M4 4H20V20H4Z M4 9H20 M9 9V20 M12 15H17 M15 12L18 15L15 18",
  metrics: "M3 17A9 9 0 0 1 21 17 M6 17H18 M12 15L16 9 M6 12L7 13 M12 8V9",
  funnel: "M4 4H20L15 10V14L12 16L9 14V10Z M8 20H16",
  survey: "M8 4H5V21H19V4H16 M8 3H16V7H8Z M8 12H10 M13 12H16 M8 16H10 M13 16H16",
  forecast: "M4 19H21 M5 17L9 12L12 14L15 8 M15 8L20 5 M15 8L20 12 M19 5H20V6 M19 12H20V11",
  "audit-trail": "M5 3H18V21H5Z M8 8H10 M8 12H10 M8 16H10 M12 8H15 M12 12H15 M12 16H15",
  benchmark: "M4 5V20H21 M7 16H18 M7 12H15 M7 8H20 M13 6V18",
  quality: "M12 3L21 7V12C20 17 16 20 12 21C8 20 4 17 3 12V7Z M7 12L10 15L17 9",
  interview: "M3 5H16V14H8L4 17V14H3Z M10 19H17L20 21V19H21V10H18 M7 9H12",
  onboarding: "M5 3H16V8 M5 21H16V17 M5 3V21 M10 12H21 M17 8L21 12L17 16",
  handover: "M4 8H19 M16 5L19 8L16 11 M20 16H5 M8 13L5 16L8 19",
  feedback: "M3 4H21V16H10L5 20V16H3Z M8 9H16 M8 13H13",
  roster: "M4 6H20V20H4Z M4 10H20 M8 4V8 M16 4V8 M8 14H11 M13 17H17",
  milestones: "M5 20V5 M5 6L12 3L19 6V13L12 10L5 13 M9 20H21 M15 16V20",
  integration: "M5 4V8 M9 4V8 M3 8H11V12A4 4 0 0 1 3 12Z M7 16V19H17V16 M15 13H21 M15 16H21",
  backup: "M5 8L12 4L19 8V16L12 20L5 16Z M5 9L12 13L19 9 M12 13V20 M21 9V14 M19 12L21 14L23 12",
  api: "M8 4H5V20H8 M16 4H19V20H16 M10 9L8 12L10 15 M14 9L16 12L14 15",
  settings: "M4 6H20 M4 12H20 M4 18H20 M8 4V8 M15 10V14 M10 16V20",
  procurement: "M3 6H6L8 16H19L21 9H7 M10 19H10.5 M17 19H17.5 M11 12H16",
  inventory: "M3 7L12 3L21 7V20H3Z M7 20V12H17V20 M7 16H17 M10 12V20",
  accounting: "M4 4H20V20H4Z M7 8H17 M8 12H11 M9.5 10.5V13.5 M14 12H17 M8 16H11 M14 16H17",
  invoice: "M5 3H17L20 6V21L17 19L14 21L11 19L8 21L5 19Z M8 8H17 M8 12H17 M8 16H13",
  "data-privacy": "M5 11H19V20H5Z M8 11V8A4 4 0 0 1 16 8V11 M12 15V17",
  records: "M4 4H20V8H4Z M5 8V20H19V8 M9 12H15 M9 16H13",
  controls: "M3 7H11V11H3Z M13 13H21V17H13Z M11 9H18V13 M13 15H6V11",
  "policy-check": "M5 3H17V11 M5 3V20H12 M8 8H14 M8 12H12 M13 17L16 20L21 14",
};

const filledSymbols: Partial<Record<SkillIconId, readonly [string, string, string?]>> = {
  word: ["M5 2H14L21 9V20Q21 22 19 22H5Q3 22 3 20V4Q3 2 5 2Z",
    "M7 12H17 M7 16H17 M7 19H13", "M14 2L21 9H16Q14 9 14 7Z"],
  ppt: ["M3 4H21Q23 4 23 6V16Q23 18 21 18H14L17 22H14L12 19L10 22H7L10 18H3Q1 18 1 16V6Q1 4 3 4Z",
    "M6 14L10 10L13 12L18 7", "M1 7Q1 4 4 4H20Q23 4 23 7Z"],
  excel: ["M4 3H20Q22 3 22 5V19Q22 21 20 21H4Q2 21 2 19V5Q2 3 4 3Z",
    "M6 10H18 M6 15H18 M10 7V17 M15 7V17", "M2 5Q2 3 4 3H20Q22 3 22 5V6H2Z"],
  folder: ["M3 6H9L11 8H21Q23 8 23 10L21 20Q21 22 19 22H3Q1 22 1 20V8Q1 6 3 6Z",
    "M5 13H18 M5 17H13", "M3 3H9L12 6H21Q22 6 22 8H11L9 6H1Q1 3 3 3Z"],
  checklist: ["M8 4V3Q8 2 10 2H14Q16 2 16 3V4H19Q21 4 21 6V20Q21 22 19 22H5Q3 22 3 20V6Q3 4 5 4Z",
    "M7 11L8.5 12.5L11 10 M13 11H17 M7 16L8.5 17.5L11 15 M13 16H17", "M8 4V3Q8 2 10 2H14Q16 2 16 3V7H8Z"],
  meeting: ["M3 3H16Q19 3 19 6V12Q19 15 16 15H10L5 19V15H3Q1 15 1 12V6Q1 3 3 3Z",
    "M5.5 8H14 M5.5 11H11", "M13 10H20Q23 10 23 13V18Q23 20 21 20H20V23L16 20H13Q11 20 11 18V16H16Q20 16 20 12V11Z"],
  note: ["M5 2H17Q20 2 20 5V20Q20 22 17 22H5Q3 22 3 20V4Q3 2 5 2Z",
    "M8 8H15 M8 12H15 M8 16H12", "M5 2H7V22H5Q3 22 3 20V4Q3 2 5 2Z"],
  pdf: ["M5 2H14L21 9V20Q21 22 19 22H5Q3 22 3 20V4Q3 2 5 2Z",
    "M7 17L9.5 11L12 17 M8 15H11 M15 17V11H18 M15 14H17", "M14 2L21 9H16Q14 9 14 7Z"],
};

export const skillIconCss = `
.zx-skill-glyph{--zx-icon-accent:#a899ff;display:inline-grid;place-items:center;flex:none;width:var(--zx-icon-size,36px);height:var(--zx-icon-size,36px);border-radius:var(--zx-icon-radius,10px);color:var(--zx-icon-accent);background:color-mix(in srgb,var(--zx-icon-accent) 15%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--zx-icon-accent) 24%,transparent)}
.zx-skill-glyph>svg{width:70%;height:70%;overflow:visible}
.zx-skill-glyph[data-group=documents]{--zx-icon-accent:#71adff}
.zx-skill-glyph[data-group=analysis]{--zx-icon-accent:#49e4c2}
.zx-skill-glyph[data-group=teamwork]{--zx-icon-accent:#c6a0ff}
.zx-skill-glyph[data-group=engineering]{--zx-icon-accent:#5bd2ff}
.zx-skill-glyph[data-group=business]{--zx-icon-accent:#ffd275}
.zx-skill-glyph[data-group=governance]{--zx-icon-accent:#ffad8d}
.zx-skill-glyph[data-kind=ppt],.zx-skill-glyph[data-kind=folder],.zx-skill-glyph[data-kind=milestones]{--zx-icon-accent:#ffbf57}
.zx-skill-glyph[data-kind=excel],.zx-skill-glyph[data-kind=inventory],.zx-skill-glyph[data-kind=quality]{--zx-icon-accent:#67e28b}
.zx-skill-glyph[data-kind=checklist],.zx-skill-glyph[data-kind=pdf],.zx-skill-glyph[data-kind=shield]{--zx-icon-accent:#ff8a8e}
.zx-skill-glyph[data-kind=workflow],.zx-skill-glyph[data-kind=image],.zx-skill-glyph[data-kind=feedback]{--zx-icon-accent:#ff9eda}
.zx-skill-glyph[data-kind=note],.zx-skill-glyph[data-kind=api]{--zx-icon-accent:#b2adff}
.zx-skill-glyph img{width:76%;height:76%;object-fit:contain;border-radius:calc(var(--zx-icon-radius,10px) / 2)}
.zx-skill-icon-picker{display:grid;gap:8px;min-width:0}
.zx-skill-icon-picker-actions{display:flex;gap:8px}
.zx-skill-icon-upload{flex:none;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;padding:0 10px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);cursor:pointer}
.zx-skill-icon-upload:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.09))}
.zx-skill-icon-error{font-size:12px;color:var(--dsw-alias-state-error-primary)}
.zx-skill-icon-trigger{display:flex;align-items:center;gap:9px;width:100%;min-height:43px;padding:5px 9px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);text-align:start;cursor:pointer}
.zx-skill-icon-trigger .zx-skill-glyph{--zx-icon-size:30px;--zx-icon-radius:8px}
.zx-skill-icon-trigger>span:last-child{margin-inline-start:auto;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.zx-skill-icon-trigger:hover,.zx-skill-icon-option:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.09))}
.zx-skill-icon-options{display:grid;gap:10px;max-height:223px;overflow:auto;border:1px solid var(--dsw-alias-border-l2);padding:9px;border-radius:9px}
.zx-skill-icon-options[hidden]{display:none}
.zx-skill-icon-drawer{display:grid;gap:7px;min-width:0}
.zx-skill-icon-drawer[hidden]{display:none}
.zx-skill-icon-search{display:flex;flex-wrap:wrap;align-items:center;gap:7px 10px}
.zx-skill-icon-search input{box-sizing:border-box;flex:1;min-width:130px;min-height:32px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:4px 8px;color:var(--dsw-alias-label-primary);background:transparent;font:inherit}
.zx-skill-icon-search input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.zx-skill-icon-search span,.zx-skill-icon-empty{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px}
.zx-skill-icon-group{margin:0;padding:0;border:0;min-width:0}
.zx-skill-icon-group legend{padding:0 0 4px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.zx-skill-icon-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(108px,100%),1fr));gap:5px}
.zx-skill-icon-option{display:flex;align-items:center;gap:6px;padding:4px 5px;min-height:34px;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--dsw-alias-label-primary);font-size:12px;text-align:start;cursor:pointer}
.zx-skill-icon-option:not(.zx-skill-icon-auto){min-width:0}
.zx-skill-icon-option[aria-pressed=true]{border-color:var(--dsw-alias-brand-primary,var(--dsw-alias-label-primary));background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.09))}
.zx-skill-icon-option .zx-skill-glyph{--zx-icon-size:29px;--zx-icon-radius:8px}
.zx-skill-icon-trigger:focus-visible,.zx-skill-icon-option:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,var(--dsw-alias-label-primary));outline-offset:-2px}
`;

export function SkillFileIcon({ kind = "skill", custom }: {kind?: SkillIconId; custom?: string}) {
  if (custom) return h("span", { className: "zx-skill-glyph", "data-kind": "custom", "aria-hidden": true },
    h("img", { src: customSkillIconUrl(custom), alt: "", draggable: false }));
  const filled = filledSymbols[kind];
  const detail = { fill: "none", stroke: "#162139", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" };
  return h("span", { className: "zx-skill-glyph", "data-kind": kind, "data-group": skillIcons[kind][0], "aria-hidden": true },
    h("svg", { viewBox: "0 0 24 24", focusable: false, "data-symbol": filled ? "filled" : "tile" },
      filled
        ? h("g", null, h("path", { d: filled[0], fill: "currentColor" }),
          filled[2] ? h("path", { d: filled[2], fill: "#fff", opacity: .56 }) : null,
          h("path", { ...detail, d: filled[1] }))
        : h("g", null, h("rect", { x: 1, y: 1, width: 22, height: 22, rx: 6, fill: "currentColor" }),
          h("path", { ...detail, d: iconPaths[kind], transform: "translate(3 3) scale(.75)", strokeWidth: 2.2 }))));
}

interface SkillIconPickerProps {
  t: Translate;
  value: string;
  name: string;
  description?: string;
  onChange: (icon: string) => void;
  onUploading?: (uploading: boolean) => void;
}

async function encodeIcon(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 4 * 1024 * 1024) throw new Error();
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = CUSTOM_ICON_SIZE;
    canvas.height = CUSTOM_ICON_SIZE;
    const context = canvas.getContext("2d");
    if (!context) throw new Error();
    const scale = CUSTOM_ICON_SIZE / Math.max(bitmap.width, bitmap.height);
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    context.drawImage(bitmap, (CUSTOM_ICON_SIZE - width) / 2, (CUSTOM_ICON_SIZE - height) / 2, width, height);
    const encoded = canvas.toDataURL("image/png").split(",")[1]?.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const value = readCustomSkillIcon("png-" + encoded);
    if (!value) throw new Error();
    return value;
  } finally {
    bitmap.close();
  }
}

export function SkillIconPicker({ t, value, name, description, onChange, onUploading }: SkillIconPickerProps) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const currentUpload = useRef(0);
  useEffect(() => () => { currentUpload.current++; }, []);
  const id = useId();
  const english = t("icon.language") === "en";
  const inferred = inferSkillIcon(name, description);
  const selected = isSkillIconId(value) ? value : "";
  const custom = readCustomSkillIcon(value);
  const visible = findSkillIcons(query);
  const label = (icon: SkillIconId) => skillIcons[icon][english ? 2 : 1];
  function option(icon: SkillIconId | "", kind: SkillIconId, title: string) {
    return h("button", {
      key: icon, type: "button", className: "zx-skill-icon-option" + (icon ? "" : " zx-skill-icon-auto"),
      "aria-pressed": !custom && selected === icon, disabled: uploading,
      onClick: () => { setUploadError(false); onChange(icon); },
    }, h(SkillFileIcon, { kind }), title);
  }
  return h("div", { className: "zx-skill-icon-picker" },
    h("span", { className: "dssm-label", id: id + "-label" }, t("icon.label")),
    h("div", { className: "zx-skill-icon-picker-actions" },
      h("button", {
        type: "button", className: "zx-skill-icon-trigger", "aria-expanded": expanded,
        "aria-controls": id, onClick: () => setExpanded(!expanded),
      }, h(SkillFileIcon, { kind: selected || inferred, custom }),
        h("span", null, custom ? t("icon.custom") : selected ? label(selected) : t("icon.auto")),
        h("span", null, t(expanded ? "icon.collapse" : "icon.picker"))),
      h("button", { type: "button", className: "zx-skill-icon-upload", disabled: uploading,
        onClick: () => fileInput.current?.click() }, t(uploading ? "loading" : "icon.upload")),
      h("input", { type: "file", ref: fileInput, hidden: true, accept: "image/png,image/jpeg,image/webp", "aria-label": t("icon.upload"),
        onChange: async event => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          input.value = "";
          if (!file) return;
          const upload = ++currentUpload.current;
          setUploading(true);
          onUploading?.(true);
          setUploadError(false);
          try {
            const encoded = await encodeIcon(file);
            if (upload === currentUpload.current) onChange(encoded);
          } catch {
            if (upload === currentUpload.current) setUploadError(true);
          } finally {
            if (upload === currentUpload.current) { setUploading(false); onUploading?.(false); }
          }
        } })),
    uploadError ? h("p", { className: "zx-skill-icon-error", role: "alert" }, t("icon.upload.error")) : null,
    h("div", { className: "zx-skill-icon-drawer", id, role: "group", "aria-labelledby": id + "-label", hidden: !expanded },
      h("div", { className: "zx-skill-icon-search" },
        h("input", { type: "search", value: query, placeholder: t("icon.search"), "aria-label": t("icon.search"),
          onChange: event => setQuery(event.target.value) }),
        h("span", { role: "status" }, t("icon.count", { count: visible.length }))),
      h("div", { className: "zx-skill-icon-options" },
        option("", inferred, t("icon.auto")),
        visible.length === 0 ? h("p", { className: "zx-skill-icon-empty" }, t("icon.search.empty")) : null,
        Object.entries(iconGroups).map(([group, names]) => {
          const icons = visible.filter(icon => skillIcons[icon][0] === group);
          return icons.length ? h("fieldset", { className: "zx-skill-icon-group", key: group },
            h("legend", null, names[english ? 1 : 0]),
            h("div", { className: "zx-skill-icon-grid" }, icons.map(icon => option(icon, icon, label(icon))))) : null;
        }))));
}
