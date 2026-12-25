# P15 Shared icons and department photos

English | [中文](portrait-faces.zh.md)

## Implementation and upgrade

K198 belongs to P15. Windows 0.3.0-rc.2 local demo, plugin 0.1.37-portraits.4. Shared commit e7b5fdb replaces individual designs from 390f787 with two shared icons. The package uses the 037 adapter and layered role views from 8b92499, excluding concurrent reading and canvas work. The desktop register starts at aaa9233ba. See plugins/zx-hr-profile/docs/portraits.md in the shared repository.

The directory, employee profile, classic board, organization members and registered supervisors supply the employee code to src/Face.tsx. Valid inline photos take precedence over the six local portraits. For missing or broken images, src/Illustration.tsx uses the icon for the recorded gender. Unmapped entries keep the initial. Records, prompts, queries and permissions are unchanged. The workbench runs independently. K196 and K197 retain the drawer and panel. F302–F305 keep packaging unchanged. H088–H091 add no arguments, privileges or storage.

Ordinary packages have empty maps. Only the local scripts/build.mjs --demo-faces build takes the six local PNG files and the codes and gender groups from the fixed roster. The numeric lookup keys carry no authority. Check the input again for a new snapshot. Use the ordinary build to remove demo data. Verify the standalone package before assembling a separate integrated candidate with scripts/zhixun-development-preview.mjs. Keep preview.cmd --menu and the existing data directory.

## Verification

Windows, Node 24.22.2. npm.cmd run typecheck, npm.cmd test with 134 tests and node scripts/verify-evidence.mjs with 32 cards passed. node scripts/check-illustrations.mjs checked the actual mapping and the two 26px icons. With HR_LAYOUT=faces, scripts/portrait-electron.mjs checked all 62 directory pages and 1,532 distinct codes. All six headquarters inspection office photos matched. The remaining 899 men and 627 women use the two shared icons. Checks covered pagination, employee profile, classic board, organization drill-down, Trading Department samples, both themes and broken images. Individual pages and tree nodes were sampled.

Plugin SHA256 A52A329A26C4823C32A391D46A583A32855E14290C62ACC0EA34AB6A11420550. The Web checkout uses feat/office-history-web. verify-baselines.ts expects release-0.0.1 and failed. Web was unchanged. Browser, production Linux and real staff authorization remain unverified. Unreleased.

The local integrated preview was updated on 2026-12-25. The 0.1.35 fallback and preview data remain intact. Checks covered eight plugins, retired dependencies, Word home without chat, branding, Excel and PPT home, the drawer and both avatar types across views. The Office helper tried to stop an already exited process. Exit and temporary folder cleanup were verified separately. SHA256 e4b31d56a633bd54d40177d6ac57817643c65dfa0f8bf0ecaf439adec457d5e5
