# People Insights · Standalone insights

[P15 / K200](plugin-capabilities.md) · Plugin 0.1.45 · 6d1c4bf · Windows RC2 development validation

Organization and employee profiles open on Insights. The original Overview is the second tab. Existing links, saved topics, full details and the traditional dashboard keep their destinations. One canvas contains the numbered summary, strengths, changes and issues, with evidence for each finding. A brief loading state precedes the canvas. Question chips below it and in the conversation start preset follow-up flows. The demo covers the group, headquarters, companies, the first three headquarters departments and the first three employees in the default directory order. The organization structure is a core chart. Departments lead with working-time utilization.

The group example reviews handover, changes in working hours and the distribution of vacancies. The employee example brings together project outcomes, the annual review and 360 feedback. Complete examples are confined to verified simulated scopes. Local rules summarize the selected scope and answer preset questions. Gaps are explained in context. The new destination preserves existing overview indices and saved formats. The input reuses K199 and H092 and reads the existing data interface. Base and host contracts, permissions and recovery follow the existing records.

Run `npm.cmd run typecheck` and `npm.cmd test` in the shared plugin. For Windows Electron, set `HR_LAYOUT=insight` and `HR_LIVE=0` and run `scripts/portrait-electron.mjs`. Use `scripts/desktop-test.mjs` and the artifact digest to validate the integrated installer. Production browser validation with the Linux backend is tracked separately.

Version 0.1.43 adds same-month comparisons for effective work utilization and travel, work categories, and overlapping training and project records. Names appear only in the three unfiltered headquarters demo departments when sample and difference thresholds are met. Employee readings tie monthly workload changes to registered projects and roles. H091 uses the separately verified hr-studio-043.py adapter and preserves older adapters. Existing base and host authorization contracts apply.

Windows Electron validation covered the group, headquarters, an employee, topics, evidence, stop and a narrow window in dark mode. All 165 plugin tests passed.

Version 0.1.44 adds internal references for education, under-40 share, rotation and utilization. Workload uses same-level medians, with the four requested units compared at group level. Employee profiles show consecutive annual reviews, department peer utilization and scripted role feedback. Historical 360 metrics remain separately visible. Validated in the Electron development preview. Integrated installer validation is separate.

Version 0.1.45 reuses the shared loading indicator. Opening, switching topics, asking questions, chart drill-down and regeneration simulate waits of 1.3 to 1.65 seconds. The question-specific chart and explanation update together. Stopping restores the last completed result. Scope changes cancel pending work. The Windows development preview verified workload breakdown, unit comparisons, department drill-down, travel and 360 with zero model calls. H091 continues to use hr-studio-044.py, with the existing host and base contracts.
