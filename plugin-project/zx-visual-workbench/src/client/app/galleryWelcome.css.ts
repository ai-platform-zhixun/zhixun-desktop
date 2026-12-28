export const GALLERY_WELCOME_CSS = `
.vw-gallery-shell[data-preview-theme=light] {
  --vw-workbench-primary: #145e46;
  --vw-workbench-on-primary: #fff;
  --wg-accent: var(--vw-workbench-primary);
}
.vw-gallery-shell[data-preview-theme=dark] {
  --vw-workbench-primary: #98ddc1;
  --vw-workbench-on-primary: #102d23;
  --wg-accent: var(--vw-workbench-primary);
}
.vw-gallery-main[data-welcome] {
  --welcome-accent: #275bd4;
  --welcome-button: #2d65d9;
  background: var(--wg-base);
}
[data-preview-theme=dark] .vw-gallery-main[data-welcome] {
  --welcome-accent: #9bb9ff;
  --welcome-button: #315dc4;
}
.vw-gallery-main[data-welcome] .vw-gallery-scroll { padding: 0; }
.vw-gallery-main[data-welcome] :is(.vw-gallery-welcome,.vw-welcome-bar) button {
  display: flex; align-items: center; justify-content: center; gap: 7px; min-width: 0;
  background: transparent; color: inherit; border: 0; border-radius: 7px; cursor: pointer;
  font: inherit; font-size: 14px; line-height: 1.45; padding: 7px 10px;
}
.vw-gallery-main[data-welcome] button:disabled { opacity: .55; cursor: default; }
.vw-gallery-main[data-welcome] button:enabled:hover { background-color: var(--wg-hover); }
.vw-gallery-main[data-welcome] button:focus-visible,
.vw-welcome-tools label:focus-within { outline: 2px solid var(--welcome-accent); outline-offset: 2px; }
.vw-gallery-main .vw-welcome-bar.vw-gallery-sidebar {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  padding: 10px clamp(12px, 3cqw, 38px);
  border: 0; border-bottom: 1px solid var(--wg-border); overflow: visible;
}
.vw-welcome-bar :is(.vw-welcome-brand,.vw-welcome-links,.vw-gallery-side-nav) {
  display: flex; align-items: center; flex-wrap: wrap; gap: 7px;
  padding: 0; overflow: visible; scrollbar-gutter: auto;
}
.vw-welcome-brand { margin-right: 12px; }
.vw-welcome-brand picture { display: flex; }
.vw-welcome-brand strong { font-weight: 500; font-size: 18px; }
.vw-gallery-main[data-welcome] .vw-welcome-bar .vw-welcome-brand button { padding: 7px; }
.vw-welcome-bar h1, .vw-gallery-main[data-welcome] .vw-welcome-bar nav button {
  margin: 0; padding: 8px 12px; font-size: 14px; font-weight: 400; line-height: 20px; border-radius: 7px;
}
.vw-welcome-bar h1 { color: var(--welcome-accent); background: color-mix(in srgb, var(--welcome-accent) 9%, transparent); }
.vw-welcome-links { margin-inline-start: auto; }
.vw-gallery-main[data-welcome] .vw-welcome-bar .vw-welcome-links button {
  border: 1px solid var(--wg-border); min-height: 36px; padding: 6px 13px;
}
.vw-gallery-main[data-welcome] .vw-welcome-bar .vw-welcome-links .vw-welcome-compose {
  color: #fff; background: var(--welcome-button); border-color: transparent;
}
.vw-welcome-compose:enabled:hover { filter: brightness(1.1); }
.vw-gallery-welcome {
  width: min(936px, 90cqw); margin-inline: auto; padding-block: clamp(25px, 4cqw, 55px);
}
.vw-welcome-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 32px; }
.vw-gallery-welcome [data-kind=chart] { --tone: #287bea; }
.vw-gallery-welcome [data-kind=group] { --tone: #009b85; }
.vw-gallery-welcome [data-kind=board] { --tone: #ef713a; }
.vw-gallery-main[data-welcome] .vw-gallery-welcome .vw-welcome-action {
  position: relative; overflow: hidden; isolation: isolate; flex-direction: column;
  align-items: flex-start; gap: 4px; text-align: start; height: clamp(98px, 11cqw, 122px);
  padding: 0 clamp(13px, 2cqw, 24px); border: 1px solid color-mix(in srgb, var(--tone) 18%, transparent);
  border-radius: 14px;
  background-image: linear-gradient(138deg, color-mix(in srgb, var(--tone) 6%, transparent), color-mix(in srgb, var(--tone) 13%, transparent));
}
[data-preview-theme=dark] .vw-welcome-action { background-color: var(--wg-panel); }
.vw-gallery-main .vw-gallery-welcome .vw-welcome-action:enabled:hover {
  background-color: color-mix(in srgb, var(--tone) 6%, transparent);
  border-color: color-mix(in srgb, var(--tone) 45%, transparent);
}
.vw-welcome-action > span:first-child { display: flex; align-items: center; gap: 7px; font-weight: 500; font-size: 19px; }
.vw-welcome-action small { font-size: 13px; color: color-mix(in srgb, var(--wg-ink) 75%, var(--wg-muted)); }
.vw-welcome-art {
  pointer-events: none; position: absolute; right: 6%; top: 50%; width: 41%; max-height: 85%;
  color: var(--tone); transform: translateY(-50%);
}
[data-preview-theme=dark] .vw-welcome-art { color: color-mix(in srgb, var(--tone) 80%, white); }
@media (prefers-reduced-motion: no-preference) {
  .vw-welcome-art { transition: transform .18s ease; }
  .vw-welcome-action:enabled:hover .vw-welcome-art { transform: translateY(-53%) scale(1.03); }
}
.vw-welcome-tools, .vw-welcome-tools > div, .vw-welcome-tools label { display: flex; align-items: center; gap: 5px; }
.vw-welcome-tools { justify-content: space-between; flex-wrap: wrap; gap: 12px; }
.vw-gallery-main[data-welcome] .vw-gallery-welcome .vw-welcome-tools button { color: var(--wg-muted); }
.vw-gallery-main[data-welcome] .vw-gallery-welcome .vw-welcome-tools button[aria-pressed=true] {
  color: var(--wg-ink); font-weight: 500; background: var(--wg-fill);
}
.vw-welcome-tools label {
  width: min(300px, 45%); min-height: 34px; padding: 4px 10px; gap: 7px;
  border: 1px solid var(--wg-border); border-radius: 8px; color: var(--wg-muted);
}
.vw-welcome-tools input {
  flex: 1; min-width: 0; width: 100%; padding: 0; border: 0; outline: 0;
  font: inherit; font-size: 14px; background: transparent; color: var(--wg-ink);
}
.vw-welcome-tools input::placeholder { color: var(--wg-muted); }
.vw-welcome-message {
  display: flex; align-items: center; justify-content: center; flex-direction: column;
  gap: 14px; min-height: 145px; color: var(--wg-muted);
}
.vw-welcome-message svg { color: var(--wg-ink); opacity: .38; }
.vw-gallery-main[data-welcome] .vw-gallery-welcome .vw-welcome-message button { color: var(--welcome-accent); border: 1px solid var(--wg-border); }
.vw-welcome-list { margin-top: 12px; }
.vw-gallery-main[data-welcome] .vw-gallery-welcome .vw-welcome-list button {
  width: 100%; text-align: start; padding: 12px 9px; gap: 14px;
}
.vw-welcome-list button > svg:first-child { color: var(--tone); }
.vw-welcome-list span { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vw-welcome-list :is(time,small,svg:last-child) { color: var(--wg-muted); font-size: 12px; }
.vw-welcome-list time { min-width: 108px; text-align: end; }
@container gallery-main (max-width: 850px) {
  .vw-welcome-bar .vw-gallery-side-nav { order: 2; width: 100%; }
  .vw-welcome-cards { gap: 10px; margin-bottom: 24px; }
  .vw-welcome-art { width: 37%; }
  .vw-welcome-action small { font-size: 12px; }
  .vw-welcome-action > span:first-child { font-size: 17px; }
  .vw-gallery-welcome[lang=en] .vw-welcome-action small { display: none; }
}
@container gallery-main (min-width: 491px) and (max-width: 740px) {
  .vw-gallery-welcome[lang=en] .vw-welcome-art { display: none; }
}
@container gallery-main (max-width: 740px) {
  .vw-welcome-action small, .vw-welcome-brand strong { display: none; }
  .vw-welcome-tools { gap: 8px; }
  .vw-welcome-bar .vw-welcome-brand { margin: 0; }
  .vw-welcome-bar .vw-gallery-side-nav { gap: 2px; }
  .vw-gallery-main[data-welcome] .vw-gallery-welcome .vw-welcome-action { height: 84px; }
  .vw-welcome-art { width: 38%; }
}
@container gallery-main (max-width: 540px) {
  .vw-welcome-bar h1, .vw-gallery-main[data-welcome] .vw-welcome-bar nav button,
  .vw-gallery-main[data-welcome] .vw-welcome-bar .vw-welcome-links button { padding-inline: 8px; font-size: 13px; }
  .vw-welcome-tools label { width: 100%; }
  .vw-welcome-list small { display: none; }
}
@container gallery-main (max-width: 490px) {
  .vw-welcome-cards { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .vw-gallery-main[data-welcome] .vw-gallery-welcome .vw-welcome-action { height: 76px; padding-left: 18px; }
  .vw-welcome-action small { display: block; }
  .vw-welcome-art { width: 78px; }
  .vw-welcome-links svg { display: none; }
}
`
