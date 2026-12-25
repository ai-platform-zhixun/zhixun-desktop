# P15 · Local HR profile files

English | [中文](portrait-local-data.zh.md)

Version 0.1.49 reads the roster, organization and employee profiles, all nine dimensions, dashboards, and local insights from `data/hr-profile.duckdb`. H089 keeps `POST /api/zx-hr-profile/v1`. H091 starts local Python in the Windows host and opens DuckDB read-only with external access and extension loading disabled. Scoped requests, tag intersections, department rosters, cancellation, throttling, and disposal use the existing entry points. Publish each replacement with a new revision. Missing or invalid input returns 503 and can be retried.

H090 returns an empty model catalog in file mode. Generation, model-assisted roster planning, and semantic model calls return 403. K197 and K200 retain the workbench entry, charts, local statistics, and rule-based answers. The archive contains the code, guides, and data-directory instructions. Keep the database on the workstation and set `ZHIXUN_HR_DATA_DIR` for an installed Windows build. Git and the package exclude data files.

F302, F303, and F315 reuse the existing shell, layout, and conversation components. The F296 preview launcher detects the shared plugin data directory when the file exists. An explicit ZHIXUN_HR_DATA_DIR takes precedence. F304 and F305 pin the 0.1.49 archives. The file reader uses local Python 3.13, DuckDB 1.5.1, and a P1 snapshot. Validate file reads, scopes, tag intersections, all nine dimensions, search, pagination, and recovery with simulated data. Track business-data acceptance, Linux Web, and production rollout individually.

On Windows the plugin passed type checking, 172 tests, and `scripts/snapshot-check.mjs`. The migrated read-only simulation represents 1,532 employees. Electron rendered 27 dimension screens and 78 chart-group insight sections against the file, with zero model requests. Comparison with the old source covered organization and unit totals, tag intersections, the directory, department rosters, and nine dimension payloads. Some lists define explicit tie ordering. The RC2 ledger source check passed. The legacy checkout still differs at the K199/K200 catalog watermark.

Windows Preview redirects APPDATA to its isolated profile. Run `python -B scripts/prepare-file-python.py` from the shared plugin to copy the installed DuckDB into a local interpreter under `data/python`. The launcher prefers that interpreter and honors an explicit `ZHIXUN_HR_PYTHON`. Git and the package exclude the local interpreter.

The verified [Windows integrated preview](windows-development.md) is active. The installer tests covered local organization and employee insights, the directory, department navigation, and the Word home. The shortcut uses the menu. The previous installer is retained and the local profile inventory matched after replacement.
