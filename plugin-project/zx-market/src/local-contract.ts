import { z } from 'zod'
import type { InvocationDescriptor } from '@deepseek-ai/dsh-typert-protocol'
import { marketSkillsResultSchema } from './contract.ts'

export const marketPackage = 'dsh-market-pro'
export const marketNamespace = 'zhixunMarket'
const version = z.string().max(120).regex(/^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/)
const packageName = z.string().regex(/^(?:@[\w.-]+\/)?[a-z0-9][\w.-]*$/)
const fields = {
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  type: z.enum(['plugin', 'skill', 'mcp']),
  name: z.string().min(1),
  version,
  category: z.string().min(1),
  description: z.string(),
  source: z.string().min(1),
  packageName: packageName.optional(),
  icon: z.string().regex(/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[a-zA-Z0-9+/=]+$/).optional(),
}

const path = z.string().max(240).refine(value => value.split('/').every(segment =>
  /^[\w@+-][\w.@+-]*$/.test(segment) && !segment.endsWith('.')
  && !/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(segment)))

export const resourceSchema = z.strictObject({ ...fields, artifact: path, sha256: z.string().regex(/^[0-9a-f]{64}$/), size: z.number().int().positive() })
const header = { schemaVersion: z.literal(1), version }
const installedSchema = z.array(z.strictObject({ packageName, version: z.string(), enabled: z.boolean(),
  managed: z.literal(true).optional(), blocked: z.boolean().optional() }))
export const manifestSchema = z.strictObject({ ...header, resources: z.array(resourceSchema).max(200) })
  .refine(value => new Set(value.resources.map(item => item.id)).size === value.resources.length, 'Duplicate resource ID')
export const catalogSchema = z.strictObject({ ...header, managedInstall: z.boolean().optional(), resources: z.array(z.strictObject({ ...fields,
  available: z.boolean(), templateUrl: z.string().url().optional(), listingOnly: z.literal(true).optional(),
  approvedResource: z.literal(true).optional(), reviewedAt: z.string().optional(),
  connectedVersion: version.optional(),
  featured: z.boolean().optional(), homepage: z.string().optional(), categoryEn: z.string().optional(),
})),
  installed: installedSchema })
export type LocalCatalog = z.infer<typeof catalogSchema>
export type LocalInstalled = z.infer<typeof installedSchema>
export const managedInstallRequest = z.strictObject({ id: fields.id, version })
export type ManagedInstallRequest = z.infer<typeof managedInstallRequest>
const managedChangeSchema = z.strictObject({ packageName, action: z.enum(['enable', 'disable', 'uninstall']) })
export type ManagedChange = z.infer<typeof managedChangeSchema>
const approvedMcpAction = managedInstallRequest.extend({ action: z.enum(['probe', 'connect', 'disconnect']) })
export type ApprovedMcpAction = z.infer<typeof approvedMcpAction>
const approvedMcpOutcome = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('tested'), toolCount: z.number() }),
  z.strictObject({ status: z.literal('connected'), toolCount: z.number() }),
  z.strictObject({ status: z.literal('disconnected') }),
  z.strictObject({ status: z.literal('failed'), reason: z.enum(['unavailable', 'not-approved', 'connect', 'list', 'cleanup', 'cancelled']) }),
])
export type ApprovedMcpOutcome = z.infer<typeof approvedMcpOutcome>
const installedSkill = z.strictObject({ id: fields.id, version, name: z.string(), directory: z.string(), fileCount: z.number(), hasScripts: z.boolean() })
export type ManagedSkillInstallation = z.infer<typeof installedSkill>
const confirmation = z.string().regex(/^[a-f0-9]{64}$/)
const configurationRequest = z.strictObject({ confirmation, decision: z.enum(['apply', 'decline']) })
export type ConfigurationRequest = z.infer<typeof configurationRequest>
const configurationPreview = z.strictObject({ confirmation: z.union([z.literal(''), confirmation]), revision: z.number().int().nonnegative(),
  lastAppliedRevision: z.number().int().nonnegative(), profiles: z.array(z.strictObject({ id: fields.id, name: z.string() })),
  changes: z.array(z.strictObject({ id: fields.id, kind: z.enum(['plugin', 'skill']), name: z.string(), version,
    diff: z.strictObject({ operation: z.enum(['none', 'install', 'disable', 'remove', 'blocked']), currentVersion: z.string().nullable() }) })) }).nullable()
const configurationOutcome = z.strictObject({ status: z.enum(['applied', 'declined', 'failed']), failures: z.array(z.string()), receiptPending: z.boolean() })

export const browseInvocations: readonly InvocationDescriptor[] = [{
  id: `${marketPackage}#${marketNamespace}/browse`, namespace: marketNamespace, service: marketNamespace, method: 'browse',
  invocation: { kind: 'direct' as const }, parameters: [],
  result: { mode: 'strict' as const, typeSymbol: `${marketPackage}#LocalCatalog`, create: () => catalogSchema },
}, {
  id: `${marketPackage}#${marketNamespace}/listSkills`, namespace: marketNamespace, service: marketNamespace, method: 'listSkills',
  invocation: { kind: 'direct' as const }, parameters: [], cancellation: { parameter: 'signal' },
  result: { mode: 'strict' as const, typeSymbol: `${marketPackage}#InstalledSkills`, create: () => marketSkillsResultSchema },
}, {
  id: `${marketPackage}#${marketNamespace}/installApproved`, namespace: marketNamespace, service: marketNamespace, method: 'installApproved',
  invocation: { kind: 'direct' as const },
  parameters: [{ name: 'request', wire: 'request', source: 'json' as const,
    codec: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ManagedInstallRequest`, create: () => managedInstallRequest } }],
  result: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ManagedInstallResult`, create: () => z.literal(true) },
}, {
  id: `${marketPackage}#${marketNamespace}/listInstalled`, namespace: marketNamespace, service: marketNamespace, method: 'listInstalled',
  invocation: { kind: 'direct' as const }, parameters: [],
  result: { mode: 'strict' as const, typeSymbol: `${marketPackage}#LocalInstalled`, create: () => installedSchema },
}, {
  id: `${marketPackage}#${marketNamespace}/changeInstalled`, namespace: marketNamespace, service: marketNamespace, method: 'changeInstalled',
  invocation: { kind: 'direct' as const },
  parameters: [{ name: 'request', wire: 'request', source: 'json' as const,
    codec: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ManagedChange`, create: () => managedChangeSchema } }],
  result: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ManagedChangeResult`, create: () => z.literal(true) },
}, {
  id: `${marketPackage}#${marketNamespace}/installSkill`, namespace: marketNamespace, service: marketNamespace, method: 'installSkill',
  invocation: { kind: 'direct' as const }, cancellation: { parameter: 'signal' },
  parameters: [{ name: 'request', wire: 'request', source: 'json' as const,
    codec: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ManagedInstallRequest`, create: () => managedInstallRequest } }],
  result: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ManagedSkillInstallation`, create: () => installedSkill },
}, {
  id: `${marketPackage}#${marketNamespace}/uninstallSkill`, namespace: marketNamespace, service: marketNamespace, method: 'uninstallSkill',
  invocation: { kind: 'direct' as const },
  parameters: [{ name: 'request', wire: 'request', source: 'json' as const,
    codec: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ManagedInstallRequest`, create: () => managedInstallRequest } }],
  result: { mode: 'strict' as const, typeSymbol: `${marketPackage}#SkillUninstallResult`, create: () => z.boolean() },
}, {
  id: `${marketPackage}#${marketNamespace}/manageMcp`, namespace: marketNamespace, service: marketNamespace, method: 'manageMcp',
  invocation: { kind: 'direct' as const }, cancellation: { parameter: 'signal' },
  parameters: [{ name: 'request', wire: 'request', source: 'json' as const,
    codec: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ApprovedMcpAction`, create: () => approvedMcpAction } }],
  result: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ApprovedMcpOutcome`, create: () => approvedMcpOutcome },
}, {
  id: `${marketPackage}#${marketNamespace}/previewConfiguration`, namespace: marketNamespace, service: marketNamespace, method: 'previewConfiguration',
  invocation: { kind: 'direct' as const }, parameters: [],
  result: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ConfigurationPreview`, create: () => configurationPreview },
}, {
  id: `${marketPackage}#${marketNamespace}/confirmConfiguration`, namespace: marketNamespace, service: marketNamespace, method: 'confirmConfiguration',
  invocation: { kind: 'direct' as const }, parameters: [{ name: 'request', wire: 'request', source: 'json' as const,
    codec: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ConfigurationRequest`, create: () => configurationRequest } }],
  result: { mode: 'strict' as const, typeSymbol: `${marketPackage}#ConfigurationOutcome`, create: () => configurationOutcome },
}]
