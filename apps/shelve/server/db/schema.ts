import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { relations, sql } from 'drizzle-orm'
import { TeamRole, Role, AuthType, InvitationStatus } from '../../../../packages/types'
import type { ApiKeyScopes, ShelveSyncConfig } from '../../../../packages/types'

const timestamps = {
  updatedAt: integer({ mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
  createdAt: integer({ mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
}

const DEFAULT_AVATAR = 'https://i.imgur.com/6VBx3io.png'
const DEFAULT_LOGO = 'https://github.com/HugoRCD/shelve/blob/main/assets/default.webp?raw=true'

export const teamRoleValues = [TeamRole.OWNER, TeamRole.ADMIN, TeamRole.MEMBER] as const
export const roleValues = [Role.USER, Role.ADMIN] as const
export const authTypeValues = [AuthType.GITHUB, AuthType.GOOGLE, AuthType.EMAIL] as const
export const invitationStatusValues = [
  InvitationStatus.PENDING,
  InvitationStatus.ACCEPTED,
  InvitationStatus.DECLINED,
  InvitationStatus.EXPIRED,
] as const
export const cliDeviceAuthStatusValues = ['pending', 'approved', 'denied', 'expired'] as const

export type CliDeviceClientMeta = {
  hostname?: string
  platform?: string
  cliVersion?: string
}

export const users = sqliteTable('users', {
  id: integer().primaryKey({ autoIncrement: true }),
  username: text({ length: 25 }).unique().notNull(),
  email: text({ length: 50 }).unique().notNull(),
  emailVerified: integer({ mode: 'boolean' }).default(false).notNull(),
  avatar: text({ length: 500 }).default(DEFAULT_AVATAR).notNull(),
  role: text({ enum: roleValues }).default(Role.USER).notNull(),
  authType: text({ enum: authTypeValues }).notNull(),
  onboarding: integer({ mode: 'boolean' }).default(false).notNull(),
  cliInstalled: integer({ mode: 'boolean' }).default(false).notNull(),
  otpCode: text({ length: 6 }),
  otpToken: text({ length: 64 }),
  otpExpiresAt: integer({ mode: 'timestamp' }),
  otpAttempts: integer().default(0),
  otpLastRequestAt: integer({ mode: 'timestamp' }),
  otpVerifyAttempts: integer().default(0).notNull(),
  ...timestamps,
})

export const accounts = sqliteTable(
  'accounts',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer()
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    provider: text({ length: 32 }).notNull(),
    providerAccountId: text({ length: 64 }).notNull(),
    accessToken: text({ length: 2048 }),
    refreshToken: text({ length: 2048 }),
    idToken: text({ length: 4096 }),
    accessTokenExpiresAt: integer({ mode: 'timestamp' }),
    refreshTokenExpiresAt: integer({ mode: 'timestamp' }),
    scope: text({ length: 500 }),
    password: text({ length: 255 }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('accounts_provider_account_idx').on(table.provider, table.providerAccountId),
    index('accounts_user_idx').on(table.userId),
  ],
)

/** Better Auth web sessions. */
export const sessions = sqliteTable(
  'sessions',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    token: text({ length: 255 }).unique().notNull(),
    userId: integer()
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    expiresAt: integer({ mode: 'timestamp' }).notNull(),
    ipAddress: text({ length: 45 }),
    userAgent: text({ length: 512 }),
    ...timestamps,
  },
  (table) => [index('sessions_user_idx').on(table.userId)],
)

/** Better Auth one-time values, such as email codes and OAuth state. */
export const verifications = sqliteTable(
  'verifications',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    identifier: text({ length: 255 }).notNull(),
    value: text({ length: 2048 }).notNull(),
    expiresAt: integer({ mode: 'timestamp' }).notNull(),
    ...timestamps,
  },
  (table) => [index('verifications_identifier_idx').on(table.identifier)],
)

/** Email code requests per email in the current hour. */
export const otpRequests = sqliteTable('otp_requests', {
  email: text({ length: 255 }).primaryKey(),
  count: integer().notNull(),
  windowStart: integer({ mode: 'timestamp' }).notNull(),
})

/** Requests counted for a rate limit in its current window. */
export const rateLimits = sqliteTable(
  'rate_limits',
  {
    key: text({ length: 128 }).primaryKey(),
    count: integer().notNull(),
    windowStart: integer({ mode: 'timestamp' }).notNull(),
  },
  (table) => [index('rate_limits_window_start_idx').on(table.windowStart)],
)

export const githubApp = sqliteTable('github_app', {
  id: integer().primaryKey({ autoIncrement: true }),
  installationId: integer().notNull(),
  isOrganisation: integer({ mode: 'boolean' }).default(false).notNull(),
  userId: integer()
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ...timestamps,
})

export const teams = sqliteTable(
  'teams',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    name: text({ length: 50 }).notNull(),
    slug: text({ length: 50 }).unique().notNull(),
    logo: text({ length: 500 }).default(DEFAULT_LOGO).notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex('teams_slug_idx').on(table.slug)],
)

export const members = sqliteTable(
  'members',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer()
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    teamId: integer()
      .references(() => teams.id, { onDelete: 'cascade' })
      .notNull(),
    role: text({ enum: teamRoleValues }).default(TeamRole.MEMBER).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('members_user_team_idx').on(table.userId, table.teamId),
    index('members_role_idx').on(table.role),
    index('members_team_role_idx').on(table.teamId, table.role),
  ],
)

export const invitations = sqliteTable(
  'invitations',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    email: text({ length: 50 }).notNull(),
    teamId: integer()
      .references(() => teams.id, { onDelete: 'cascade' })
      .notNull(),
    role: text({ enum: teamRoleValues }).default(TeamRole.MEMBER).notNull(),
    token: text({ length: 64 }).unique().notNull(),
    status: text({ enum: invitationStatusValues }).default(InvitationStatus.PENDING).notNull(),
    invitedById: integer().references(() => users.id, { onDelete: 'set null' }),
    expiresAt: integer({ mode: 'timestamp' }).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('invitations_token_idx').on(table.token),
    uniqueIndex('invitations_email_team_idx').on(table.email, table.teamId),
    index('invitations_team_idx').on(table.teamId),
    index('invitations_status_idx').on(table.status),
  ],
)

export const projects = sqliteTable(
  'projects',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    name: text({ length: 50 }).notNull(),
    teamId: integer()
      .references(() => teams.id, { onDelete: 'cascade' })
      .notNull(),
    description: text({ length: 500 }).default('').notNull(),
    repository: text({ length: 200 }).default('').notNull(),
    projectManager: text({ length: 200 }).default('').notNull(),
    homepage: text({ length: 200 }).default('').notNull(),
    variablePrefix: text({ length: 500 }).default('').notNull(),
    logo: text({ length: 500 }).default(DEFAULT_LOGO).notNull(),
    encryptedDek: text({ length: 1024 }),
    syncPolicy: text({ mode: 'json' }).$type<ShelveSyncConfig | null>(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('projects_team_name_idx').on(table.teamId, table.name),
    index('projects_team_idx').on(table.teamId),
  ],
)

export const variableGroups = sqliteTable(
  'variable_groups',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    name: text({ length: 50 }).notNull(),
    description: text({ length: 500 }).default('').notNull(),
    position: integer().default(0).notNull(),
    projectId: integer()
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('variable_groups_project_name_idx').on(table.projectId, table.name),
    index('variable_groups_project_idx').on(table.projectId),
  ],
)

export const variables = sqliteTable(
  'variables',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    projectId: integer()
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    key: text({ length: 50 }).notNull(),
    description: text({ length: 500 }),
    groupId: integer().references(() => variableGroups.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('variables_project_key_idx').on(table.projectId, table.key),
    index('variables_key_idx').on(table.key),
    index('variables_project_idx').on(table.projectId),
    index('variables_group_idx').on(table.groupId),
  ],
)

export const variableValues = sqliteTable(
  'variable_values',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    variableId: integer()
      .references(() => variables.id, { onDelete: 'cascade' })
      .notNull(),
    environmentId: integer()
      .references(() => environments.id, { onDelete: 'cascade' })
      .notNull(),
    value: text({ length: 4000 }).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('variable_values_variable_env_idx').on(table.variableId, table.environmentId),
    index('variable_values_env_idx').on(table.environmentId),
  ],
)

/** API keys, Better Auth's `apikey` model with Shelve scopes, IP allowlist and `lastUsedIp`. */
export const apiKeys = sqliteTable(
  'api_keys',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    key: text({ length: 64 }).unique().notNull(),
    start: text({ length: 16 }).notNull(),
    name: text({ length: 25 }).notNull(),
    referenceId: integer()
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    scopes: text({ mode: 'json' }).$type<ApiKeyScopes>().default({ permissions: [] }).notNull(),
    allowedCidrs: text({ mode: 'json' }).$type<string[]>().default([]).notNull(),
    expiresAt: integer({ mode: 'timestamp' }),
    lastRequest: integer({ mode: 'timestamp' }),
    lastUsedIp: text({ length: 45 }),
    configId: text({ length: 32 }).default('default').notNull(),
    prefix: text({ length: 32 }),
    enabled: integer({ mode: 'boolean' }).default(true).notNull(),
    rateLimitEnabled: integer({ mode: 'boolean' }).default(false).notNull(),
    rateLimitTimeWindow: integer(),
    rateLimitMax: integer(),
    requestCount: integer().default(0).notNull(),
    remaining: integer(),
    refillInterval: integer(),
    refillAmount: integer(),
    lastRefillAt: integer({ mode: 'timestamp' }),
    permissions: text({ length: 2048 }),
    metadata: text({ length: 2048 }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('api_keys_key_idx').on(table.key),
    index('api_keys_reference_idx').on(table.referenceId),
    index('api_keys_start_idx').on(table.start),
  ],
)

export const cliDeviceAuth = sqliteTable(
  'cli_device_auth',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    deviceCodeHash: text({ length: 64 }).unique().notNull(),
    userCode: text({ length: 9 }).unique().notNull(),
    status: text({ enum: cliDeviceAuthStatusValues }).default('pending').notNull(),
    userId: integer().references(() => users.id, { onDelete: 'cascade' }),
    apiKeyId: integer().references(() => apiKeys.id, { onDelete: 'set null' }),
    accessToken: text({ length: 128 }),
    clientMeta: text({ mode: 'json' }).$type<CliDeviceClientMeta>(),
    ip: text({ length: 45 }),
    expiresAt: integer({ mode: 'timestamp' }).notNull(),
    createdAt: integer({ mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    uniqueIndex('cli_device_auth_user_code_idx').on(table.userCode),
    index('cli_device_auth_expires_idx').on(table.expiresAt),
  ],
)

export const environments = sqliteTable(
  'environments',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    name: text({ length: 25 }).notNull(),
    teamId: integer()
      .references(() => teams.id, { onDelete: 'cascade' })
      .notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('environments_team_name_idx').on(table.teamId, table.name),
    index('environments_team_idx').on(table.teamId),
  ],
)

export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    teamId: integer(),
    actorType: text({ length: 16 }).notNull(),
    actorId: integer(),
    action: text({ length: 64 }).notNull(),
    resourceType: text({ length: 32 }),
    resourceId: text({ length: 64 }),
    ip: text({ length: 45 }),
    userAgent: text({ length: 256 }),
    metadata: text({ mode: 'json' }).$type<Record<string, unknown>>(),
    createdAt: integer({ mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index('audit_logs_team_idx').on(table.teamId),
    index('audit_logs_created_idx').on(table.createdAt),
    index('audit_logs_team_created_idx').on(table.teamId, table.createdAt),
    index('audit_logs_action_idx').on(table.action),
  ],
)

export const teamStats = sqliteTable(
  'team_stats',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    teamId: integer()
      .unique()
      .references(() => teams.id, { onDelete: 'set null' }),
    pushCount: integer('push_count').notNull().default(0),
    pullCount: integer('pull_count').notNull().default(0),
    ...timestamps,
  },
  (table) => [uniqueIndex('team_stats_id_idx').on(table.id)],
)

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}))

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
}))

export const githubAppRelations = relations(githubApp, ({ one }) => ({
  users: one(users, {
    fields: [githubApp.userId],
    references: [users.id],
  }),
}))

export const teamsRelations = relations(teams, ({ many }) => ({
  members: many(members),
  projects: many(projects),
  environments: many(environments),
  invitations: many(invitations),
  auditLogs: many(auditLogs),
}))

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  team: one(teams, {
    fields: [auditLogs.teamId],
    references: [teams.id],
  }),
}))

export const membersRelations = relations(members, ({ one }) => ({
  team: one(teams, {
    fields: [members.teamId],
    references: [teams.id],
  }),
  user: one(users, {
    fields: [members.userId],
    references: [users.id],
  }),
}))

export const invitationsRelations = relations(invitations, ({ one }) => ({
  team: one(teams, {
    fields: [invitations.teamId],
    references: [teams.id],
  }),
  invitedBy: one(users, {
    fields: [invitations.invitedById],
    references: [users.id],
  }),
}))

export const projectsRelations = relations(projects, ({ one, many }) => ({
  team: one(teams, {
    fields: [projects.teamId],
    references: [teams.id],
  }),
  variableGroups: many(variableGroups),
}))

export const variableGroupsRelations = relations(variableGroups, ({ one, many }) => ({
  project: one(projects, {
    fields: [variableGroups.projectId],
    references: [projects.id],
  }),
  variables: many(variables),
}))

export const variablesRelations = relations(variables, ({ one, many }) => ({
  project: one(projects, {
    fields: [variables.projectId],
    references: [projects.id],
  }),
  group: one(variableGroups, {
    fields: [variables.groupId],
    references: [variableGroups.id],
  }),
  values: many(variableValues),
}))

export const apiKeysRelations = relations(apiKeys, ({ one }) => ({
  user: one(users, {
    fields: [apiKeys.referenceId],
    references: [users.id],
  }),
}))

export const environmentsRelations = relations(environments, ({ one, many }) => ({
  team: one(teams, {
    fields: [environments.teamId],
    references: [teams.id],
  }),
  values: many(variableValues),
}))

export const variableValuesRelations = relations(variableValues, ({ one }) => ({
  variable: one(variables, {
    fields: [variableValues.variableId],
    references: [variables.id],
  }),
  environment: one(environments, {
    fields: [variableValues.environmentId],
    references: [environments.id],
  }),
}))
