-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "accounts";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "community";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "projects";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "social";

-- CreateEnum
CREATE TYPE "projects"."e_workspace_status" AS ENUM ('active', 'paused', 'done');

-- CreateEnum
CREATE TYPE "social"."e_friend_request_status" AS ENUM ('pending', 'accepted', 'rejected', 'cancelled');

-- CreateEnum
CREATE TYPE "projects"."e_invitation_status" AS ENUM ('pending', 'accepted', 'rejected', 'cancelled');

-- CreateEnum
CREATE TYPE "projects"."e_record_source" AS ENUM ('timer', 'manual');

-- CreateEnum
CREATE TYPE "projects"."e_timer_status" AS ENUM ('running', 'paused', 'stopped');

-- CreateEnum
CREATE TYPE "projects"."e_reaction_code" AS ENUM ('like', 'heart', 'clap', 'celebrate', 'wow');

-- CreateEnum
CREATE TYPE "community"."e_report_reason" AS ENUM ('spam', 'abuse', 'inappropriate', 'privacy', 'other');

-- CreateEnum
CREATE TYPE "community"."e_report_status" AS ENUM ('received', 'reviewing', 'closed');

-- CreateEnum
CREATE TYPE "accounts"."e_identifier_kind" AS ENUM ('login_id', 'handle');

-- CreateTable
CREATE TABLE "accounts"."users" (
    "id" UUID NOT NULL,
    "login_id" VARCHAR(32) NOT NULL,
    "handle" VARCHAR(32),
    "nickname" VARCHAR(100),
    "password_hash" TEXT,
    "auth_version" INTEGER NOT NULL DEFAULT 0,
    "biography" TEXT,
    "profile_photo_object_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_users" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."auth_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "refresh_token_hash" VARCHAR(128) NOT NULL,
    "access_token_hash" VARCHAR(128) NOT NULL,
    "access_expires_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_auth_sessions" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."policy_documents" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "version" VARCHAR(64) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "language" VARCHAR(8) NOT NULL DEFAULT 'ko',
    "effective_at" TIMESTAMPTZ(3) NOT NULL,
    "requires_reconsent" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_policy_documents" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."policy_consents" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "policy_document_id" UUID NOT NULL,
    "agreed_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_policy_consents" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social"."friend_requests" (
    "id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "status" "social"."e_friend_request_status" NOT NULL DEFAULT 'pending',
    "responded_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_friend_requests" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social"."friendships" (
    "id" UUID NOT NULL,
    "user_low_id" UUID NOT NULL,
    "user_high_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_friendships" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social"."user_blocks" (
    "id" UUID NOT NULL,
    "blocker_id" UUID NOT NULL,
    "blocked_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_user_blocks" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects"."projects" (
    "id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "cover_photo_object_id" UUID,
    "terminated_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "deletion_operation_id" UUID,

    CONSTRAINT "pk_projects" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects"."project_memberships" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "left_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_project_memberships" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects"."project_workspaces" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "status" "projects"."e_workspace_status" NOT NULL DEFAULT 'active',
    "yarn_notes" TEXT,
    "needle_notes" TEXT,
    "ended_at" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "deletion_operation_id" UUID,

    CONSTRAINT "pk_project_workspaces" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects"."workspace_transfers" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "from_project_id" UUID NOT NULL,
    "to_project_id" UUID NOT NULL,
    "from_membership_id" UUID NOT NULL,
    "to_membership_id" UUID NOT NULL,
    "workspace_version" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_workspace_transfers" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects"."project_invitations" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "status" "projects"."e_invitation_status" NOT NULL DEFAULT 'pending',
    "responded_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_project_invitations" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects"."project_counters" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,
    "target_value" INTEGER,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "deletion_operation_id" UUID,

    CONSTRAINT "pk_project_counters" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects"."project_records" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "source" "projects"."e_record_source" NOT NULL,
    "body" TEXT,
    "duration_seconds" INTEGER NOT NULL,
    "recorded_at" TIMESTAMPTZ(3) NOT NULL,
    "photo_object_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "deletion_operation_id" UUID,

    CONSTRAINT "pk_project_records" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects"."record_comments" (
    "id" UUID NOT NULL,
    "record_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "deletion_operation_id" UUID,

    CONSTRAINT "pk_record_comments" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects"."record_reactions" (
    "id" UUID NOT NULL,
    "record_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "emoji_code" "projects"."e_reaction_code" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_record_reactions" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "community"."reports" (
    "id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "target_user_id" UUID NOT NULL,
    "reason_code" "community"."e_report_reason" NOT NULL,
    "detail" TEXT,
    "target_snapshot" JSONB NOT NULL,
    "status" "community"."e_report_status" NOT NULL DEFAULT 'received',
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_reports" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."stored_objects" (
    "id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "storage_code" VARCHAR(64) NOT NULL,
    "object_key" VARCHAR(512) NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "byte_size" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "purged_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_stored_objects" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."user_identifiers" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "accounts"."e_identifier_kind" NOT NULL,
    "value" VARCHAR(32) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_user_identifiers" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."recovery_codes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code_hash" VARCHAR(128) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_recovery_codes" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."system_principals" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_system_principals" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."auth_attempt_limits" (
    "id" UUID NOT NULL,
    "attempt_key" CHAR(64) NOT NULL,
    "attempt_count" INTEGER NOT NULL,
    "window_started_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_auth_attempt_limits" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."command_receipts" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "command_type" VARCHAR(64) NOT NULL,
    "request_hash" CHAR(64) NOT NULL,
    "result" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_command_receipts" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects"."project_timers" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "status" "projects"."e_timer_status" NOT NULL DEFAULT 'running',
    "started_at" TIMESTAMPTZ(3),
    "accumulated_seconds" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "stopped_at" TIMESTAMPTZ(3),
    "record_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_project_timers" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "community"."report_actions" (
    "id" UUID NOT NULL,
    "report_id" UUID NOT NULL,
    "action_code" VARCHAR(64) NOT NULL,
    "reason" TEXT NOT NULL,
    "result" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "pk_report_actions" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ux_users_login_id" ON "accounts"."users"("login_id");

-- CreateIndex
CREATE UNIQUE INDEX "ux_users_handle" ON "accounts"."users"("handle");

-- CreateIndex
CREATE INDEX "ix_users_nickname_id" ON "accounts"."users"("nickname", "id");

-- CreateIndex
CREATE INDEX "ix_users_profile_photo" ON "accounts"."users"("profile_photo_object_id");

-- CreateIndex
CREATE UNIQUE INDEX "ux_auth_sessions_refresh_token_hash" ON "accounts"."auth_sessions"("refresh_token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "ux_auth_sessions_access_token_hash" ON "accounts"."auth_sessions"("access_token_hash");

-- CreateIndex
CREATE INDEX "ix_auth_sessions_user_expiry" ON "accounts"."auth_sessions"("user_id", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "ux_policy_documents_code_version" ON "accounts"."policy_documents"("code", "version");

-- CreateIndex
CREATE UNIQUE INDEX "ux_policy_documents_code_effective" ON "accounts"."policy_documents"("code", "effective_at");

-- CreateIndex
CREATE INDEX "ix_policy_consents_user_time" ON "accounts"."policy_consents"("user_id", "agreed_at");

-- CreateIndex
CREATE INDEX "ix_policy_consents_document" ON "accounts"."policy_consents"("policy_document_id");

-- CreateIndex
CREATE UNIQUE INDEX "ux_policy_consents_user_document" ON "accounts"."policy_consents"("user_id", "policy_document_id");

-- CreateIndex
CREATE INDEX "ix_friend_requests_pair_status" ON "social"."friend_requests"("sender_id", "recipient_id", "status");

-- CreateIndex
CREATE INDEX "ix_friend_requests_inbox" ON "social"."friend_requests"("recipient_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "ix_friendships_high_active" ON "social"."friendships"("user_high_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "ux_friendships_pair" ON "social"."friendships"("user_low_id", "user_high_id");

-- CreateIndex
CREATE INDEX "ix_user_blocks_target_active" ON "social"."user_blocks"("blocked_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "ux_user_blocks_pair" ON "social"."user_blocks"("blocker_id", "blocked_id");

-- CreateIndex
CREATE INDEX "ix_projects_owner_active" ON "projects"."projects"("owner_user_id", "deleted_at");

-- CreateIndex
CREATE INDEX "ix_projects_cover_photo" ON "projects"."projects"("cover_photo_object_id");

-- CreateIndex
CREATE INDEX "ix_projects_deletion_operation" ON "projects"."projects"("deletion_operation_id");

-- CreateIndex
CREATE INDEX "ix_project_memberships_project_user" ON "projects"."project_memberships"("project_id", "user_id");

-- CreateIndex
CREATE INDEX "ix_project_memberships_user_period" ON "projects"."project_memberships"("user_id", "left_at", "created_at");

-- CreateIndex
CREATE INDEX "ix_project_workspaces_owner_status" ON "projects"."project_workspaces"("owner_user_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "ix_project_workspaces_deletion_operation" ON "projects"."project_workspaces"("deletion_operation_id");

-- CreateIndex
CREATE UNIQUE INDEX "ux_project_workspaces_project_owner" ON "projects"."project_workspaces"("project_id", "owner_user_id");

-- CreateIndex
CREATE INDEX "ix_workspace_transfers_from_project" ON "projects"."workspace_transfers"("from_project_id");

-- CreateIndex
CREATE INDEX "ix_workspace_transfers_to_project" ON "projects"."workspace_transfers"("to_project_id");

-- CreateIndex
CREATE INDEX "ix_workspace_transfers_from_membership" ON "projects"."workspace_transfers"("from_membership_id");

-- CreateIndex
CREATE INDEX "ix_workspace_transfers_to_membership" ON "projects"."workspace_transfers"("to_membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "ux_workspace_transfers_workspace_version" ON "projects"."workspace_transfers"("workspace_id", "workspace_version");

-- CreateIndex
CREATE INDEX "ix_project_invitations_target" ON "projects"."project_invitations"("project_id", "recipient_id", "status");

-- CreateIndex
CREATE INDEX "ix_project_invitations_inbox" ON "projects"."project_invitations"("recipient_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "ix_project_invitations_sender" ON "projects"."project_invitations"("sender_id", "status");

-- CreateIndex
CREATE INDEX "ix_project_counters_workspace_active" ON "projects"."project_counters"("workspace_id", "deleted_at");

-- CreateIndex
CREATE INDEX "ix_project_counters_deletion_operation" ON "projects"."project_counters"("deletion_operation_id");

-- CreateIndex
CREATE INDEX "ix_project_records_workspace_time" ON "projects"."project_records"("workspace_id", "recorded_at", "id");

-- CreateIndex
CREATE INDEX "ix_project_records_author_time" ON "projects"."project_records"("author_id", "recorded_at", "id");

-- CreateIndex
CREATE INDEX "ix_project_records_deletion_operation" ON "projects"."project_records"("deletion_operation_id");

-- CreateIndex
CREATE INDEX "ix_project_records_photo" ON "projects"."project_records"("photo_object_id");

-- CreateIndex
CREATE INDEX "ix_record_comments_record_time" ON "projects"."record_comments"("record_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "ix_record_comments_author" ON "projects"."record_comments"("author_id");

-- CreateIndex
CREATE INDEX "ix_record_comments_deletion_operation" ON "projects"."record_comments"("deletion_operation_id");

-- CreateIndex
CREATE INDEX "ix_record_reactions_user" ON "projects"."record_reactions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "ux_record_reactions_record_user_emoji" ON "projects"."record_reactions"("record_id", "user_id", "emoji_code");

-- CreateIndex
CREATE INDEX "ix_reports_reporter_time" ON "community"."reports"("reporter_id", "created_at");

-- CreateIndex
CREATE INDEX "ix_reports_target_time" ON "community"."reports"("target_user_id", "created_at");

-- CreateIndex
CREATE INDEX "ix_reports_status_time" ON "community"."reports"("status", "created_at", "id");

-- CreateIndex
CREATE INDEX "ix_stored_objects_owner" ON "accounts"."stored_objects"("owner_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "ux_stored_objects_storage_key" ON "accounts"."stored_objects"("storage_code", "object_key");

-- CreateIndex
CREATE INDEX "ix_user_identifiers_user_kind" ON "accounts"."user_identifiers"("user_id", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "ux_user_identifiers_kind_value" ON "accounts"."user_identifiers"("kind", "value");

-- CreateIndex
CREATE UNIQUE INDEX "ux_recovery_codes_hash" ON "accounts"."recovery_codes"("code_hash");

-- CreateIndex
CREATE INDEX "ix_recovery_codes_user_state" ON "accounts"."recovery_codes"("user_id", "used_at", "revoked_at");

-- CreateIndex
CREATE UNIQUE INDEX "ux_system_principals_code" ON "accounts"."system_principals"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ux_auth_attempt_limits_key" ON "accounts"."auth_attempt_limits"("attempt_key");

-- CreateIndex
CREATE INDEX "ix_auth_attempt_limits_expires" ON "accounts"."auth_attempt_limits"("expires_at", "id");

-- CreateIndex
CREATE INDEX "ix_command_receipts_actor_time" ON "accounts"."command_receipts"("actor_user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ux_project_timers_record" ON "projects"."project_timers"("record_id");

-- CreateIndex
CREATE INDEX "ix_project_timers_workspace_state" ON "projects"."project_timers"("workspace_id", "status");

-- CreateIndex
CREATE INDEX "ix_project_timers_owner" ON "projects"."project_timers"("owner_user_id");

-- CreateIndex
CREATE INDEX "ix_report_actions_report_time" ON "community"."report_actions"("report_id", "created_at", "id");


-- ===== 설계 제약 (CHECK·부분 고유 인덱스, prisma/design-constraints.sql과 같은 내용) =====


ALTER TABLE projects.project_workspaces
  ADD CONSTRAINT ck_project_workspaces_done_time
  CHECK ((status = 'done') = (ended_at IS NOT NULL)),
  ADD CONSTRAINT ck_project_workspaces_version
  CHECK (version >= 0);

ALTER TABLE projects.project_counters
  ADD CONSTRAINT ck_project_counters_value
  CHECK (value >= 0 AND (target_value IS NULL OR target_value >= 0)),
  ADD CONSTRAINT ck_project_counters_version_order
  CHECK (version >= 0 AND sort_order >= 0);

ALTER TABLE accounts.users
  ADD CONSTRAINT ck_users_auth_version
  CHECK (auth_version >= 0),
  ADD CONSTRAINT ck_users_erasure
  CHECK (deleted_at IS NULL OR (password_hash IS NULL AND handle IS NULL AND nickname IS NULL AND biography IS NULL AND profile_photo_object_id IS NULL)),
  ADD CONSTRAINT ck_users_active_secrets
  CHECK (deleted_at IS NOT NULL OR (password_hash IS NOT NULL AND handle IS NOT NULL AND nickname IS NOT NULL));

ALTER TABLE accounts.auth_attempt_limits
  ADD CONSTRAINT ck_auth_attempt_limits_window
  CHECK (attempt_count BETWEEN 1 AND 11 AND expires_at > window_started_at AND expires_at <= window_started_at + interval '10 minutes');

ALTER TABLE accounts.user_identifiers
  ADD CONSTRAINT ck_user_identifiers_format
  CHECK (value ~ '^[a-z0-9][a-z0-9_.]{1,30}[a-z0-9]$' AND value NOT LIKE '%..%');

ALTER TABLE accounts.command_receipts
  ADD CONSTRAINT ck_command_receipts_request_hash
  CHECK (request_hash ~ '^[0-9a-f]{64}$');

ALTER TABLE accounts.policy_documents
  ADD CONSTRAINT ck_policy_documents_language
  CHECK (language = 'ko');

ALTER TABLE projects.project_timers
  ADD CONSTRAINT ck_project_timers_duration_version
  CHECK (accumulated_seconds >= 0 AND version >= 0),
  ADD CONSTRAINT ck_project_timers_running_time
  CHECK ((status = 'running') = (started_at IS NOT NULL)),
  ADD CONSTRAINT ck_project_timers_stop_result
  CHECK ((status = 'stopped') = (stopped_at IS NOT NULL AND record_id IS NOT NULL)),
  ADD CONSTRAINT ck_project_timers_unfinished_result
  CHECK (status = 'stopped' OR (stopped_at IS NULL AND record_id IS NULL));

ALTER TABLE projects.project_records
  ADD CONSTRAINT ck_project_records_duration
  CHECK (duration_seconds >= 0);

ALTER TABLE social.friendships
  ADD CONSTRAINT ck_friendships_order
  CHECK (user_low_id < user_high_id);

ALTER TABLE social.friend_requests
  ADD CONSTRAINT ck_friend_requests_distinct_users
  CHECK (sender_id <> recipient_id);

ALTER TABLE social.user_blocks
  ADD CONSTRAINT ck_user_blocks_distinct_users
  CHECK (blocker_id <> blocked_id);

ALTER TABLE projects.project_invitations
  ADD CONSTRAINT ck_project_invitations_distinct_users
  CHECK (sender_id <> recipient_id);

ALTER TABLE community.reports
  ADD CONSTRAINT ck_reports_other_detail
  CHECK (reason_code <> 'other' OR (detail IS NOT NULL AND length(btrim(detail)) > 0)),
  ADD CONSTRAINT ck_reports_closed_time
  CHECK ((status = 'closed') = (closed_at IS NOT NULL));

ALTER TABLE projects.workspace_transfers
  ADD CONSTRAINT ck_workspace_transfers_distinct_projects
  CHECK (from_project_id <> to_project_id),
  ADD CONSTRAINT ck_workspace_transfers_distinct_memberships
  CHECK (from_membership_id <> to_membership_id),
  ADD CONSTRAINT ck_workspace_transfers_version
  CHECK (workspace_version > 0);

ALTER TABLE accounts.stored_objects
  ADD CONSTRAINT ck_stored_objects_integrity
  CHECK (byte_size >= 0 AND sha256 ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT ck_stored_objects_purge_state
  CHECK (purged_at IS NULL OR deleted_at IS NOT NULL);

-- 직접 삭제한 행만 작업 식별자를 갖습니다. 부모 삭제는 자식 행을 변경하지 않습니다.
ALTER TABLE projects.projects
  ADD CONSTRAINT ck_projects_deletion_operation
  CHECK ((deleted_at IS NULL) = (deletion_operation_id IS NULL));
ALTER TABLE projects.project_workspaces
  ADD CONSTRAINT ck_project_workspaces_deletion_operation
  CHECK ((deleted_at IS NULL) = (deletion_operation_id IS NULL));
ALTER TABLE projects.project_counters
  ADD CONSTRAINT ck_project_counters_deletion_operation
  CHECK ((deleted_at IS NULL) = (deletion_operation_id IS NULL));
ALTER TABLE projects.project_records
  ADD CONSTRAINT ck_project_records_deletion_operation
  CHECK ((deleted_at IS NULL) = (deletion_operation_id IS NULL));
ALTER TABLE projects.record_comments
  ADD CONSTRAINT ck_record_comments_deletion_operation
  CHECK ((deleted_at IS NULL) = (deletion_operation_id IS NULL));

-- 종료한 참여와 처리한 요청은 이력으로 남깁니다. 유효한 관계만 제한합니다.
CREATE UNIQUE INDEX ux_project_memberships_current
  ON projects.project_memberships (project_id, user_id)
  WHERE left_at IS NULL AND deleted_at IS NULL;

-- 반대 방향의 대기 요청도 같은 사용자 쌍으로 취급합니다.
CREATE UNIQUE INDEX ux_friend_requests_pending_pair
  ON social.friend_requests (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id))
  WHERE status = 'pending' AND deleted_at IS NULL;

CREATE UNIQUE INDEX ux_project_invitations_pending
  ON projects.project_invitations (project_id, recipient_id)
  WHERE status = 'pending' AND deleted_at IS NULL;

-- 일시정지도 이어할 타이머로 취급합니다. 작업 공간 이관은 이 조건을 바꾸지 않습니다.
CREATE UNIQUE INDEX ux_project_timers_current
  ON projects.project_timers (workspace_id)
  WHERE status IN ('running', 'paused') AND deleted_at IS NULL;
