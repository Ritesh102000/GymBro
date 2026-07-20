/*
  Warnings:

  - A unique constraint covering the columns `[slug]` on the table `trainer_profiles` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "SlotStatus" AS ENUM ('OPEN', 'HELD', 'BOOKED', 'BLOCKED', 'RETIRED');

-- CreateEnum
CREATE TYPE "HoldStatus" AS ENUM ('ACTIVE', 'CONVERTED', 'EXPIRED', 'RELEASED');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'RESCHEDULE_REQUESTED', 'CANCELED', 'COMPLETED', 'CLIENT_NO_SHOW', 'TRAINER_NO_SHOW', 'REFUND_PENDING', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('SCHEDULED', 'JOINABLE', 'IN_PROGRESS', 'COMPLETED', 'CANCELED');

-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('SENT', 'DELIVERED', 'READ', 'REMOVED');

-- CreateEnum
CREATE TYPE "WorkoutPlanStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ASSIGNED', 'ACTIVE', 'COMPLETED', 'REPLACED', 'CANCELED');

-- CreateEnum
CREATE TYPE "WorkoutLogStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "MediaStatus" AS ENUM ('REQUESTED', 'UPLOADED', 'SCANNING', 'QUARANTINED', 'REJECTED', 'READY', 'DELETED');

-- CreateEnum
CREATE TYPE "DevicePlatform" AS ENUM ('IOS', 'ANDROID', 'WEB');

-- AlterTable
ALTER TABLE "trainer_profiles" ADD COLUMN     "hourly_rate_paise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "is_visible" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "public_headline" VARCHAR(180),
ADD COLUMN     "rating_basis" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "rating_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "slug" VARCHAR(120);

-- CreateTable
CREATE TABLE "availability_templates" (
    "id" UUID NOT NULL,
    "trainer_profile_id" UUID NOT NULL,
    "timezone" VARCHAR(64) NOT NULL,
    "weekday" INTEGER NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    "slot_minutes" INTEGER NOT NULL DEFAULT 50,
    "buffer_minutes" INTEGER NOT NULL DEFAULT 10,
    "version" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "availability_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability_exceptions" (
    "id" UUID NOT NULL,
    "trainer_profile_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6) NOT NULL,
    "available" BOOLEAN NOT NULL DEFAULT false,
    "reason_code" VARCHAR(64),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "availability_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slots" (
    "id" UUID NOT NULL,
    "trainer_profile_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6) NOT NULL,
    "status" "SlotStatus" NOT NULL DEFAULT 'OPEN',
    "capacity" INTEGER NOT NULL DEFAULT 1,
    "source_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slot_holds" (
    "id" UUID NOT NULL,
    "slot_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "status" "HoldStatus" NOT NULL DEFAULT 'ACTIVE',
    "idempotency_key" VARCHAR(128) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "converted_at" TIMESTAMPTZ(6),
    "released_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "slot_holds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "trainer_profile_id" UUID NOT NULL,
    "slot_id" UUID NOT NULL,
    "hold_id" UUID NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "price_paise" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "policy_version" VARCHAR(32) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "cancellation_code" VARCHAR(64),
    "confirmed_at" TIMESTAMPTZ(6),
    "canceled_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_transitions" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "from_status" "BookingStatus" NOT NULL,
    "to_status" "BookingStatus" NOT NULL,
    "actor_id" UUID,
    "reason_code" VARCHAR(64),
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "booking_transitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package_products" (
    "id" UUID NOT NULL,
    "trainer_profile_id" UUID,
    "name" VARCHAR(120) NOT NULL,
    "session_credits" INTEGER NOT NULL,
    "price_paise" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "package_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_movements" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "package_product_id" UUID,
    "booking_id" UUID,
    "quantity" INTEGER NOT NULL,
    "reason" VARCHAR(64) NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "credit_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_orders" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "provider" VARCHAR(32) NOT NULL,
    "provider_order_id" VARCHAR(128) NOT NULL,
    "provider_payment_id" VARCHAR(128),
    "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
    "amount_paise" INTEGER NOT NULL,
    "refunded_paise" INTEGER NOT NULL DEFAULT 0,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "idempotency_key" VARCHAR(128) NOT NULL,
    "captured_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "payment_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_events" (
    "id" UUID NOT NULL,
    "provider" VARCHAR(32) NOT NULL,
    "provider_event_id" VARCHAR(128) NOT NULL,
    "event_type" VARCHAR(96) NOT NULL,
    "payload_hash" VARCHAR(64) NOT NULL,
    "evidence" JSONB NOT NULL DEFAULT '{}',
    "processed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "provider_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_journals" (
    "id" UUID NOT NULL,
    "reference_type" VARCHAR(64) NOT NULL,
    "reference_id" UUID NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "effective_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "ledger_journals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" UUID NOT NULL,
    "journal_id" UUID NOT NULL,
    "account_key" VARCHAR(96) NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_sessions" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "provider_room_id" VARCHAR(128),
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "evidence" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "training_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "category" VARCHAR(64) NOT NULL,
    "title" VARCHAR(140) NOT NULL,
    "body" VARCHAR(500) NOT NULL,
    "resource_type" VARCHAR(64),
    "resource_id" UUID,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" UUID NOT NULL,
    "booking_id" UUID,
    "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_participants" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "last_read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "conversation_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "client_message_id" UUID NOT NULL,
    "body" VARCHAR(4000) NOT NULL,
    "status" "MessageStatus" NOT NULL DEFAULT 'SENT',
    "reply_to_id" UUID,
    "attachment_media_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_reports" (
    "id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "reason_code" VARCHAR(64) NOT NULL,
    "notes" VARCHAR(500),
    "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "message_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goals" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "title" VARCHAR(140) NOT NULL,
    "description" VARCHAR(1000),
    "target" JSONB NOT NULL DEFAULT '{}',
    "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercises" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "category" VARCHAR(64) NOT NULL,
    "equipment" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "muscle_groups" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "instructions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_plans" (
    "id" UUID NOT NULL,
    "trainer_profile_id" UUID NOT NULL,
    "title" VARCHAR(140) NOT NULL,
    "description" VARCHAR(1000),
    "status" "WorkoutPlanStatus" NOT NULL DEFAULT 'DRAFT',
    "current_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "workout_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_plan_versions" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "authored_by" UUID NOT NULL,
    "source" VARCHAR(24) NOT NULL DEFAULT 'TRAINER',
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "workout_plan_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_assignments" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "trainer_profile_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "plan_version" INTEGER NOT NULL,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ASSIGNED',
    "starts_on" DATE NOT NULL,
    "ends_on" DATE,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "workout_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_logs" (
    "id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "scheduled_on" DATE NOT NULL,
    "status" "WorkoutLogStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "effort" INTEGER,
    "notes" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "workout_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_logs" (
    "id" UUID NOT NULL,
    "workout_log_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "set_index" INTEGER NOT NULL,
    "reps" INTEGER,
    "weight_grams" INTEGER,
    "duration_seconds" INTEGER,
    "distance_meters" INTEGER,
    "effort" INTEGER,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "exercise_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progress_measurements" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "kind" VARCHAR(64) NOT NULL,
    "value_integer" INTEGER NOT NULL,
    "unit" VARCHAR(24) NOT NULL,
    "measured_at" TIMESTAMPTZ(6) NOT NULL,
    "source" VARCHAR(24) NOT NULL DEFAULT 'MANUAL',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "progress_measurements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_notes" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "trainer_profile_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "body" VARCHAR(4000) NOT NULL,
    "client_visible" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "session_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "trainer_profile_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "body" VARCHAR(2000),
    "status" VARCHAR(24) NOT NULL DEFAULT 'PUBLISHED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "purpose" VARCHAR(64) NOT NULL,
    "status" "MediaStatus" NOT NULL DEFAULT 'REQUESTED',
    "quarantine_key" VARCHAR(512) NOT NULL,
    "safe_object_key" VARCHAR(512),
    "thumbnail_key" VARCHAR(512),
    "content_type" VARCHAR(128) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "checksum_sha256" VARCHAR(64) NOT NULL,
    "decision_code" VARCHAR(64),
    "scan_metadata" JSONB NOT NULL DEFAULT '{}',
    "ready_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_registrations" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "platform" "DevicePlatform" NOT NULL,
    "device_id" VARCHAR(255) NOT NULL,
    "push_token" VARCHAR(512),
    "app_version" VARCHAR(32),
    "locale" VARCHAR(16),
    "timezone" VARCHAR(64),
    "last_seen_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "device_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "availability_templates_trainer_profile_id_weekday_active_idx" ON "availability_templates"("trainer_profile_id", "weekday", "active");

-- CreateIndex
CREATE INDEX "availability_exceptions_trainer_profile_id_starts_at_ends_a_idx" ON "availability_exceptions"("trainer_profile_id", "starts_at", "ends_at");

-- CreateIndex
CREATE INDEX "slots_trainer_profile_id_status_starts_at_idx" ON "slots"("trainer_profile_id", "status", "starts_at");

-- CreateIndex
CREATE UNIQUE INDEX "slots_trainer_profile_id_starts_at_ends_at_key" ON "slots"("trainer_profile_id", "starts_at", "ends_at");

-- CreateIndex
CREATE INDEX "slot_holds_slot_id_status_expires_at_idx" ON "slot_holds"("slot_id", "status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "slot_holds_client_id_idempotency_key_key" ON "slot_holds"("client_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_hold_id_key" ON "bookings"("hold_id");

-- CreateIndex
CREATE INDEX "bookings_client_id_status_created_at_idx" ON "bookings"("client_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "bookings_trainer_profile_id_status_created_at_idx" ON "bookings"("trainer_profile_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_one_per_slot" ON "bookings"("slot_id");

-- CreateIndex
CREATE INDEX "booking_transitions_booking_id_created_at_idx" ON "booking_transitions"("booking_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "credit_movements_idempotency_key_key" ON "credit_movements"("idempotency_key");

-- CreateIndex
CREATE INDEX "credit_movements_user_id_created_at_idx" ON "credit_movements"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_provider_order_id_key" ON "payment_orders"("provider_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_idempotency_key_key" ON "payment_orders"("idempotency_key");

-- CreateIndex
CREATE INDEX "payment_orders_booking_id_status_idx" ON "payment_orders"("booking_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "provider_events_provider_provider_event_id_key" ON "provider_events"("provider", "provider_event_id");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_journals_idempotency_key_key" ON "ledger_journals"("idempotency_key");

-- CreateIndex
CREATE INDEX "ledger_journals_reference_type_reference_id_idx" ON "ledger_journals"("reference_type", "reference_id");

-- CreateIndex
CREATE INDEX "ledger_entries_journal_id_idx" ON "ledger_entries"("journal_id");

-- CreateIndex
CREATE INDEX "ledger_entries_account_key_created_at_idx" ON "ledger_entries"("account_key", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "training_sessions_booking_id_key" ON "training_sessions"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_idempotency_key_key" ON "notifications"("idempotency_key");

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_created_at_idx" ON "notifications"("user_id", "read_at", "created_at");

-- CreateIndex
CREATE INDEX "conversation_participants_user_id_updated_at_idx" ON "conversation_participants"("user_id", "updated_at");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_participants_conversation_id_user_id_key" ON "conversation_participants"("conversation_id", "user_id");

-- CreateIndex
CREATE INDEX "messages_conversation_id_created_at_idx" ON "messages"("conversation_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "messages_sender_id_client_message_id_key" ON "messages"("sender_id", "client_message_id");

-- CreateIndex
CREATE UNIQUE INDEX "message_reports_message_id_reporter_id_key" ON "message_reports"("message_id", "reporter_id");

-- CreateIndex
CREATE INDEX "goals_client_id_status_idx" ON "goals"("client_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "exercises_slug_key" ON "exercises"("slug");

-- CreateIndex
CREATE INDEX "exercises_category_active_idx" ON "exercises"("category", "active");

-- CreateIndex
CREATE INDEX "workout_plans_trainer_profile_id_status_idx" ON "workout_plans"("trainer_profile_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "workout_plan_versions_plan_id_version_key" ON "workout_plan_versions"("plan_id", "version");

-- CreateIndex
CREATE INDEX "workout_assignments_client_id_status_idx" ON "workout_assignments"("client_id", "status");

-- CreateIndex
CREATE INDEX "workout_logs_client_id_completed_at_idx" ON "workout_logs"("client_id", "completed_at");

-- CreateIndex
CREATE UNIQUE INDEX "workout_logs_assignment_id_scheduled_on_key" ON "workout_logs"("assignment_id", "scheduled_on");

-- CreateIndex
CREATE UNIQUE INDEX "exercise_logs_workout_log_id_exercise_id_set_index_key" ON "exercise_logs"("workout_log_id", "exercise_id", "set_index");

-- CreateIndex
CREATE INDEX "progress_measurements_client_id_kind_measured_at_idx" ON "progress_measurements"("client_id", "kind", "measured_at");

-- CreateIndex
CREATE INDEX "session_notes_session_id_created_at_idx" ON "session_notes"("session_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_booking_id_key" ON "reviews"("booking_id");

-- CreateIndex
CREATE INDEX "reviews_trainer_profile_id_status_created_at_idx" ON "reviews"("trainer_profile_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_quarantine_key_key" ON "media_assets"("quarantine_key");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_safe_object_key_key" ON "media_assets"("safe_object_key");

-- CreateIndex
CREATE INDEX "media_assets_owner_id_purpose_status_idx" ON "media_assets"("owner_id", "purpose", "status");

-- CreateIndex
CREATE INDEX "device_registrations_user_id_revoked_at_idx" ON "device_registrations"("user_id", "revoked_at");

-- CreateIndex
CREATE UNIQUE INDEX "device_registrations_user_id_device_id_key" ON "device_registrations"("user_id", "device_id");

-- Marketplace, money, measurement, and media invariants.
ALTER TABLE "trainer_profiles" ADD CONSTRAINT "trainer_public_money_and_rating_bounds"
  CHECK ("hourly_rate_paise" >= 0 AND "rating_basis" BETWEEN 0 AND 500 AND "rating_count" >= 0);
ALTER TABLE "availability_templates" ADD CONSTRAINT "availability_template_bounds"
  CHECK ("weekday" BETWEEN 0 AND 6 AND "start_minute" >= 0 AND "end_minute" <= 1440
    AND "start_minute" < "end_minute" AND "slot_minutes" > 0 AND "buffer_minutes" >= 0);
ALTER TABLE "availability_exceptions" ADD CONSTRAINT "availability_exception_order"
  CHECK ("ends_at" > "starts_at");
ALTER TABLE "slots" ADD CONSTRAINT "slot_time_and_capacity"
  CHECK ("ends_at" > "starts_at" AND "capacity" = 1);
ALTER TABLE "slot_holds" ADD CONSTRAINT "slot_hold_expiry_order"
  CHECK ("expires_at" > "created_at");
ALTER TABLE "bookings" ADD CONSTRAINT "booking_money_bounds"
  CHECK ("price_paise" >= 0 AND "currency" = 'INR');
ALTER TABLE "package_products" ADD CONSTRAINT "package_product_bounds"
  CHECK ("session_credits" > 0 AND "price_paise" >= 0 AND "currency" = 'INR');
ALTER TABLE "credit_movements" ADD CONSTRAINT "credit_movement_nonzero" CHECK ("quantity" <> 0);
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_money_bounds"
  CHECK ("amount_paise" >= 0 AND "refunded_paise" >= 0
    AND "refunded_paise" <= "amount_paise" AND "currency" = 'INR');
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entry_currency" CHECK ("currency" = 'INR');
ALTER TABLE "messages" ADD CONSTRAINT "message_body_or_attachment"
  CHECK (length(trim("body")) > 0 OR cardinality("attachment_media_ids") > 0);
ALTER TABLE "workout_logs" ADD CONSTRAINT "workout_effort_bounds"
  CHECK ("effort" IS NULL OR "effort" BETWEEN 1 AND 10);
ALTER TABLE "exercise_logs" ADD CONSTRAINT "exercise_log_nonnegative"
  CHECK (("reps" IS NULL OR "reps" >= 0) AND ("weight_grams" IS NULL OR "weight_grams" >= 0)
    AND ("duration_seconds" IS NULL OR "duration_seconds" >= 0)
    AND ("distance_meters" IS NULL OR "distance_meters" >= 0)
    AND ("effort" IS NULL OR "effort" BETWEEN 1 AND 10));
ALTER TABLE "reviews" ADD CONSTRAINT "review_rating_bounds" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "media_assets" ADD CONSTRAINT "media_asset_size" CHECK ("size_bytes" > 0);

-- Financial and historical facts are append-only; corrections use compensating rows/new versions.
CREATE TRIGGER booking_transitions_append_only BEFORE UPDATE OR DELETE ON "booking_transitions"
  FOR EACH ROW EXECUTE FUNCTION fp_reject_append_only_mutation();
CREATE TRIGGER credit_movements_append_only BEFORE UPDATE OR DELETE ON "credit_movements"
  FOR EACH ROW EXECUTE FUNCTION fp_reject_append_only_mutation();
CREATE TRIGGER provider_events_append_only BEFORE UPDATE OR DELETE ON "provider_events"
  FOR EACH ROW EXECUTE FUNCTION fp_reject_append_only_mutation();
CREATE TRIGGER ledger_journals_append_only BEFORE UPDATE OR DELETE ON "ledger_journals"
  FOR EACH ROW EXECUTE FUNCTION fp_reject_append_only_mutation();
CREATE TRIGGER ledger_entries_append_only BEFORE UPDATE OR DELETE ON "ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION fp_reject_append_only_mutation();
CREATE TRIGGER workout_plan_versions_append_only BEFORE UPDATE OR DELETE ON "workout_plan_versions"
  FOR EACH ROW EXECUTE FUNCTION fp_reject_append_only_mutation();

-- CreateIndex
CREATE UNIQUE INDEX "trainer_profiles_slug_key" ON "trainer_profiles"("slug");
