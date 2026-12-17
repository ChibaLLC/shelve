CREATE TABLE `accounts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`userId` integer NOT NULL,
	`provider` text(32) NOT NULL,
	`providerAccountId` text(64) NOT NULL,
	`accessToken` text(2048),
	`refreshToken` text(2048),
	`idToken` text(4096),
	`accessTokenExpiresAt` integer,
	`refreshTokenExpiresAt` integer,
	`scope` text(500),
	`password` text(255),
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_provider_account_idx` ON `accounts` (`provider`,`providerAccountId`);--> statement-breakpoint
CREATE INDEX `accounts_user_idx` ON `accounts` (`userId`);--> statement-breakpoint
CREATE TABLE `api_keys` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text(64) NOT NULL,
	`start` text(16) NOT NULL,
	`name` text(25) NOT NULL,
	`referenceId` integer NOT NULL,
	`scopes` text DEFAULT '{"permissions":[]}' NOT NULL,
	`allowedCidrs` text DEFAULT '[]' NOT NULL,
	`expiresAt` integer,
	`lastRequest` integer,
	`lastUsedIp` text(45),
	`configId` text(32) DEFAULT 'default' NOT NULL,
	`prefix` text(32),
	`enabled` integer DEFAULT true NOT NULL,
	`rateLimitEnabled` integer DEFAULT false NOT NULL,
	`rateLimitTimeWindow` integer,
	`rateLimitMax` integer,
	`requestCount` integer DEFAULT 0 NOT NULL,
	`remaining` integer,
	`refillInterval` integer,
	`refillAmount` integer,
	`lastRefillAt` integer,
	`permissions` text(2048),
	`metadata` text(2048),
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`referenceId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `api_keys_key_unique` ON `api_keys` (`key`);--> statement-breakpoint
CREATE UNIQUE INDEX `api_keys_key_idx` ON `api_keys` (`key`);--> statement-breakpoint
CREATE INDEX `api_keys_reference_idx` ON `api_keys` (`referenceId`);--> statement-breakpoint
CREATE INDEX `api_keys_start_idx` ON `api_keys` (`start`);--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`teamId` integer,
	`actorType` text(16) NOT NULL,
	`actorId` integer,
	`action` text(64) NOT NULL,
	`resourceType` text(32),
	`resourceId` text(64),
	`ip` text(45),
	`userAgent` text(256),
	`metadata` text,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_logs_team_idx` ON `audit_logs` (`teamId`);--> statement-breakpoint
CREATE INDEX `audit_logs_created_idx` ON `audit_logs` (`createdAt`);--> statement-breakpoint
CREATE INDEX `audit_logs_team_created_idx` ON `audit_logs` (`teamId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `audit_logs_action_idx` ON `audit_logs` (`action`);--> statement-breakpoint
CREATE TABLE `cli_device_auth` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`deviceCodeHash` text(64) NOT NULL,
	`userCode` text(9) NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`userId` integer,
	`apiKeyId` integer,
	`accessToken` text(128),
	`clientMeta` text,
	`ip` text(45),
	`expiresAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`apiKeyId`) REFERENCES `api_keys`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cli_device_auth_deviceCodeHash_unique` ON `cli_device_auth` (`deviceCodeHash`);--> statement-breakpoint
CREATE UNIQUE INDEX `cli_device_auth_userCode_unique` ON `cli_device_auth` (`userCode`);--> statement-breakpoint
CREATE UNIQUE INDEX `cli_device_auth_user_code_idx` ON `cli_device_auth` (`userCode`);--> statement-breakpoint
CREATE INDEX `cli_device_auth_expires_idx` ON `cli_device_auth` (`expiresAt`);--> statement-breakpoint
CREATE TABLE `environments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text(25) NOT NULL,
	`teamId` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`teamId`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `environments_team_name_idx` ON `environments` (`teamId`,`name`);--> statement-breakpoint
CREATE INDEX `environments_team_idx` ON `environments` (`teamId`);--> statement-breakpoint
CREATE TABLE `github_app` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`installationId` integer NOT NULL,
	`isOrganisation` integer DEFAULT false NOT NULL,
	`userId` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `invitations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text(50) NOT NULL,
	`teamId` integer NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	`token` text(64) NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`invitedById` integer,
	`expiresAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`teamId`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`invitedById`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_token_unique` ON `invitations` (`token`);--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_token_idx` ON `invitations` (`token`);--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_email_team_idx` ON `invitations` (`email`,`teamId`);--> statement-breakpoint
CREATE INDEX `invitations_team_idx` ON `invitations` (`teamId`);--> statement-breakpoint
CREATE INDEX `invitations_status_idx` ON `invitations` (`status`);--> statement-breakpoint
CREATE TABLE `members` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`userId` integer NOT NULL,
	`teamId` integer NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`teamId`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `members_user_team_idx` ON `members` (`userId`,`teamId`);--> statement-breakpoint
CREATE INDEX `members_role_idx` ON `members` (`role`);--> statement-breakpoint
CREATE INDEX `members_team_role_idx` ON `members` (`teamId`,`role`);--> statement-breakpoint
CREATE TABLE `otp_requests` (
	`email` text(255) PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`windowStart` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text(50) NOT NULL,
	`teamId` integer NOT NULL,
	`description` text(500) DEFAULT '' NOT NULL,
	`repository` text(200) DEFAULT '' NOT NULL,
	`projectManager` text(200) DEFAULT '' NOT NULL,
	`homepage` text(200) DEFAULT '' NOT NULL,
	`variablePrefix` text(500) DEFAULT '' NOT NULL,
	`logo` text(500) DEFAULT 'https://github.com/HugoRCD/shelve/blob/main/assets/default.webp?raw=true' NOT NULL,
	`encryptedDek` text(1024),
	`syncPolicy` text,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`teamId`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `projects_team_name_idx` ON `projects` (`teamId`,`name`);--> statement-breakpoint
CREATE INDEX `projects_team_idx` ON `projects` (`teamId`);--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` text(128) PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`windowStart` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `rate_limits_window_start_idx` ON `rate_limits` (`windowStart`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`token` text(255) NOT NULL,
	`userId` integer NOT NULL,
	`expiresAt` integer NOT NULL,
	`ipAddress` text(45),
	`userAgent` text(512),
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_unique` ON `sessions` (`token`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`userId`);--> statement-breakpoint
CREATE TABLE `team_stats` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`teamId` integer,
	`push_count` integer DEFAULT 0 NOT NULL,
	`pull_count` integer DEFAULT 0 NOT NULL,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`teamId`) REFERENCES `teams`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `team_stats_teamId_unique` ON `team_stats` (`teamId`);--> statement-breakpoint
CREATE UNIQUE INDEX `team_stats_id_idx` ON `team_stats` (`id`);--> statement-breakpoint
CREATE TABLE `teams` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text(50) NOT NULL,
	`slug` text(50) NOT NULL,
	`logo` text(500) DEFAULT 'https://github.com/HugoRCD/shelve/blob/main/assets/default.webp?raw=true' NOT NULL,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `teams_slug_unique` ON `teams` (`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `teams_slug_idx` ON `teams` (`slug`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`username` text(25) NOT NULL,
	`email` text(50) NOT NULL,
	`emailVerified` integer DEFAULT false NOT NULL,
	`avatar` text(500) DEFAULT 'https://i.imgur.com/6VBx3io.png' NOT NULL,
	`role` text DEFAULT 'user' NOT NULL,
	`authType` text NOT NULL,
	`onboarding` integer DEFAULT false NOT NULL,
	`cliInstalled` integer DEFAULT false NOT NULL,
	`otpCode` text(6),
	`otpToken` text(64),
	`otpExpiresAt` integer,
	`otpAttempts` integer DEFAULT 0,
	`otpLastRequestAt` integer,
	`otpVerifyAttempts` integer DEFAULT 0 NOT NULL,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `variable_groups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text(50) NOT NULL,
	`description` text(500) DEFAULT '' NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`projectId` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `variable_groups_project_name_idx` ON `variable_groups` (`projectId`,`name`);--> statement-breakpoint
CREATE INDEX `variable_groups_project_idx` ON `variable_groups` (`projectId`);--> statement-breakpoint
CREATE TABLE `variable_values` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`variableId` integer NOT NULL,
	`environmentId` integer NOT NULL,
	`value` text(4000) NOT NULL,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`variableId`) REFERENCES `variables`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`environmentId`) REFERENCES `environments`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `variable_values_variable_env_idx` ON `variable_values` (`variableId`,`environmentId`);--> statement-breakpoint
CREATE INDEX `variable_values_env_idx` ON `variable_values` (`environmentId`);--> statement-breakpoint
CREATE TABLE `variables` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projectId` integer NOT NULL,
	`key` text(50) NOT NULL,
	`description` text(500),
	`groupId` integer,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`groupId`) REFERENCES `variable_groups`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `variables_project_key_idx` ON `variables` (`projectId`,`key`);--> statement-breakpoint
CREATE INDEX `variables_key_idx` ON `variables` (`key`);--> statement-breakpoint
CREATE INDEX `variables_project_idx` ON `variables` (`projectId`);--> statement-breakpoint
CREATE INDEX `variables_group_idx` ON `variables` (`groupId`);--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`identifier` text(255) NOT NULL,
	`value` text(2048) NOT NULL,
	`expiresAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verifications_identifier_idx` ON `verifications` (`identifier`);