import { createElement as h } from "react";
import { Switch } from "@deepseek-ai/dsh-client-ui-primitives";

export const skillSwitchCss = `
button.zx-skill-switch{--dsw-alias-switch-thumb:#fff;--dsw-alias-label-primary-foreground:#fff;--dsw-focus-ring-color:#209b61;width:38px;height:22px;padding:2px;border-radius:999px;background:#666c73}
button.zx-skill-switch[aria-checked=true]{background:#209b61}
button.zx-skill-switch>span{width:18px;height:18px;background:#fff}
button.zx-skill-switch[aria-checked=true]>span{transform:translateX(16px)}
@media(prefers-reduced-motion:reduce){button.zx-skill-switch>span{transition:none}}
`;

export function SkillSwitch({ on, label, disabled, onClick }: {
  on: boolean;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return h(Switch, { checked: on, label, disabled, onChange: onClick, className: "zx-skill-switch" });
}
