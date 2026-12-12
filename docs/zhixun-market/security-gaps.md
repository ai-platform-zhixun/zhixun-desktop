# Zhixun market enterprise authorization and installation acceptance

English | [中文](security-gaps.zh.md)

The market Host exposes the catalog and controlled installation. Artifact verification identifies missing or modified files. Verify enterprise admission at installation and loading entry points outside the market as well.

See the [Zhixun enterprise market implementation plan](implementation-plan.md) for delivery stages, Desktop main process and Host responsibilities, policy acknowledgments, and pilot targets.

## Development identity

The server injects local test identities in development. Test configuration supplies fixed subject IDs, departments, and roles for separate verification of resource visibility and administrator operations. Catalog, download, publication, and policy services consume the authorization context resolved by the server. The production identity adapter remains pending and will be verified with real employee accounts and administrator authorization. [Production access](operations.md#connections)

## Configuration confirmation and emergency withdrawal

Apply ordinary enterprise configuration after employee confirmation. Authorized administrators publish and lift emergency blocks. Verify that signed policies apply at the installation, loading, and controlled invocation entry points. Confirm that accepted configuration and older policies cannot lift a block.

## Offline runtime authorization

Continue to enforce verified cached blocks offline. When an administrator requires runtime authorization for an enterprise plugin version, the client stops its process tree and prevents reloading on expiry. See the [implementation plan](implementation-plan.md) for scope, lifetime, and expiry handling.

The local installer tests cover offline expiry, Host and child process exit, offline restart blocking, and reconnection. Protocol tests cover system clock rollback. Actual Windows sleep and resume remain in production acceptance. Runtime authorization applies to protected plugin versions. If active MCP connections or ongoing tasks need separate deadlines, verify their isolation independently.

## Installation acceptance

| Entry point | Acceptance checks |
| --- | --- |
| Native plugin interface, management Remotes, and agent tools | Check the enterprise overlay and Host gateway restrictions. Verify that the controlled installation endpoint accepts only approved resource IDs and versions. [Host gateway policy](../../apps/desktop-host/src/managed-settings.ts) |
| CLI, package manager, and Profile/Loader | Use an isolated Profile to verify write authorization, the lockfile, and loading after restart. [CLI plugin entry point](../../apps/cli/src/plugin.ts) |
| Skills, MCP, and terminal file permissions | In the DCE SUPER HARNESS Windows enterprise pilot installation, verify complete skill writes, MCP credential isolation, authorization at configuration startup, and Windows ACLs for standard employees on policy and artifact directories. |
| Plugin dependencies | Use approved artifacts and their full dependency closure to verify online installation, offline load admission, idempotence, and recovery. New installation requires exact-version approval from the market. |
| Packaged market address | Check the installed configuration and HTTPS endpoint. Verify that a signed installer upgrade replaces the address, preserves `local-data`, and leaves the workspace usable when the market configuration is invalid. [Signed installer acceptance](../../apps/desktop/packaging/README.md#enterprise-windows-release) |
