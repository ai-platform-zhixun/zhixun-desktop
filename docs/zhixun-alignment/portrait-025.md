# HR profile 0.1.25 layout and default model instructions

English | [中文](portrait-025.zh.md)

## Desktop scope

P15, K197, H090, H091 and F303. Windows 0.3.0-rc.2 on desktop baseline fab7ec516 with shared plugin a280dc5 installed first. Keep the lower-left entry and adapter 017. Based on [the prior release](portrait-024.md) and Context Insights, revise the organization overview, shared charts, management recommendations and system instructions. No chart workbench installation, settings screen, host switch, new permission, base runtime or Web change is required. Retain 0.1.24 for rollback.

## User scenarios

- Open the organization overview to see headcount, attendance, travel and hours followed by age, weekday hours, personnel status, education and staffing events. Switch weekday hours to the credentials and assessment matrix. The traditional board puts scope and dimensions on one row and hides chat. The hours tab compares a complete week, daily hours and start and finish times. Heat cells show two decimals and keep gaps for missing data. Layout follows available width. See GroupBoard.tsx, Visuals.tsx, SourceCharts.tsx and layout.css.
- Opening and navigation only prefetch permitted data. Questions, profile generation, management actions, reports and chart interpretation use the selected model. WeKnora provides scoped statistics. The profilePrompt.ts system role represents a group HR expert. The generation.ts module adds guidance for the active dimension and cited evidence. The semantic.ts adapter shares the same role. Planning returns only tool fields. Interpretation separates facts from inference and asks for an owner, action and observable outcome. Hours cannot determine performance. H090 streaming and cancellation are unchanged.
- Heat chart interpretation receives only anonymous aggregates. Clock values use the chart format. With no model, preserve charts and prompt for selection. Unverified numbers or malformed citations in suggestions trigger one correction with the same role. A second failure preserves the canvas and offers retry. Management decisions need human review.

## Verification evidence

Windows simulation P1-20261219.1. Type checking, 19 checks from layout, stream, regions and studio and three generation checks for advice correction, allowed tools and department scope passed. Plugin SHA256 52b9d4921aef1c05a294bd531dd63b1e0777c00cb01be28f5fb4b74408041597.

The standalone Electron harness scripts/portrait-electron.mjs used HR_LAYOUT=density in light and dark themes. With chat open at 1280 × 820 the full first view improved from six metrics and four panels to six metrics and eight panels. All were visible at 1440 × 900 too. HR_LAYOUT=chat and management with HR_LIVE=1 verified the role during planning and both interpretations in a rotation follow-up. Interpretation also carried action instructions. Work-hours advice triggered one correction retaining the same requirements. No broad data audit, per-dimension live-model sweep, Web verification or production validation was performed.

Windows 0.3.0-rc.2 combined development preview HR 0.1.25, plugin a280dc5. Verified desktop entry, boards in both themes, rings, heat map, matrix, navigation, workday bands and on-demand behavior. Preview and user data verified. Unreleased. SHA256 d8a7d2aaa2c857fe830ee7028ecf8cc9c56acad51e2f517c13f1ddd9d7cbe19a
