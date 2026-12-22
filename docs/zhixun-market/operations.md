---
description: "Find the operating procedures for Zhixun enterprise market connections, releases, withdrawals, updates, and data recovery."
---

# Zhixun enterprise market operations and troubleshooting

English | [中文](operations.zh.md)

## Summary

Use this page for release administration and first-line support. Check each operation with the service responsible for it. The market manages resources and employee configuration, the model gateway manages chat access, and the software update source manages client versions. See the [implementation plan](implementation-plan.md#production-release-checklist) for production release status.

## Table of Contents

- [Local testing and production access](#connections)
- [Administrator operations](#administration)
- [Troubleshoot employee clients](#diagnostics)
- [Updates and data recovery](#recovery)

<a id="connections"></a>

## Local testing and production access

For local testing, double-click `zhixun-server/start.cmd`, then open DCE SUPER HARNESS from the desktop. The market API defaults to `127.0.0.1:4318`, and the management console uses `127.0.0.1:4319`. A health response of `status: ok` confirms that the market API responds. Verify employee catalog access and administrator sign-in separately. [Windows development Server](../../../zhixun-server/README.md#windows-本地启停)

```powershell
Invoke-RestMethod -Uri 'http://127.0.0.1:4318/health'
```

The release administrator fixes the internal market HTTPS IP and port in the signed installer. The client reads its market address and trust settings from the installed resource. The current Windows development Server listens on loopback and uses test identities. Production access still requires a deployment identity adapter and verification of the actual HTTPS endpoint. [Signed enterprise packaging](../../apps/desktop/packaging/README.md#enterprise-windows-release)

<a id="administration"></a>

## Administrator operations

| Goal | Action and result |
| --- | --- |
| Publish a plugin artifact | Register, upload, and review the artifact before publishing to all employees or selected departments. Administration MCP can prepare a release. An administrator reviews and confirms it in MCP library → Administration MCP → Management actions. Employee installation requires exact-version approval. [Plugin publication and administration MCP](../../../zhixun-server/README.md#用命令行联调发布) |
| Publish or withdraw a Skill or MCP template | Open Employee publication from the library card. Withdrawal removes employee access to the listing and artifact. Installed Skill copies and active MCP connections are handled at their points of use. [Skill and MCP publication](../../../zhixun-server/README.md#批准的-skill-和-mcp-模板) |
| Change or roll back employee configuration | Check publications and receipts in Scene packs → Employee configuration. Rollback publishes a new configuration revision for employees to confirm again. The last successful revision represents completion of all changes. [Employee configuration](../../../zhixun-server/README.md#普通企业配置) |
| Withdraw a plugin in an emergency | Publish an exact-version withdrawal or package block. Record the affected version and policy sequence, then check terminal receipts. A pending terminal has yet to confirm deactivation. Review the reported reason for failures. [Emergency withdrawal and offline rules](implementation-plan.md#emergency-withdrawal-and-ordinary-configuration) |

<a id="diagnostics"></a>

## Troubleshoot employee clients

| Symptom | What to check first |
| --- | --- |
| Enterprise market configuration is unavailable | Verify the installer source and version, then check its `resources/enterprise-market.json`. The resource digest must match the application manifest. Ask the release administrator for a corrected installer when the configuration is invalid. |
| The enterprise market credential is unavailable | Check that the launch environment supplies the employee credential and that its identity belongs to the market organization and intended department. The administrator credential and administration MCP credential each serve their own administration entry point. |
| The enterprise market is temporarily unavailable | Check the IP, port, HTTPS certificate, and market API listener. If the API is healthy, check the employee credential, department permissions, and catalog endpoint. When the model gateway is available, the workspace and chat follow gateway availability. |
| A listed plugin is awaiting artifact approval | Check whether the exact package and version have an approved artifact and whether the employee's department is in scope. Catalog listings and artifact approvals are recorded separately. |
| An installed plugin stops offline or cannot load after restart | Check whether the version is withdrawn or requires a runtime authorization. A protected version can run offline in its current session for up to 24 hours after the last issuance. A restart requires renewal online. |
| The console still shows a withdrawal pending or configuration unapplied | Check the last online time, client version, and failure summary in Devices and enrollment → Zhixun terminal monitoring. Employees confirm ordinary configuration. Emergency deactivation depends on an actual receipt. |
| The client sees no update or cannot check for updates | Check the software update source, selected client channel, channel manifest, and corresponding signed installer. The market health check covers the market API. |

<a id="recovery"></a>

## Updates and data recovery

Publish an installable target version before enabling its minimum-version requirement. The current client retains a received mandatory update decision in the running process. Persistence across restarts remains pending. Installed clients update to a higher version. To recover from a faulty client release, deliver the fix in a version eligible for upgrade. [Software publishing and minimum version](../../../zhixun-server/README.md#终端监控与软件发布源)

Installer upgrades preserve `local-data` in the client installation directory. Server recovery uses the market and Desktop Pro directories from the same backup. When moving a market to a new IP, retain its organization ID, signing key, artifacts, and policy sequence. Publish an upgrade with the new address while the old update source remains reachable. [Backup and recovery](../../../zhixun-server/README.md#文件备份与恢复) · [Signed installer upgrade verification](../../apps/desktop/packaging/README.md#enterprise-windows-release)
