-- Three-week prepaid recurring coaching packages and active trainer-client engagements.

CREATE TYPE "PackageEnrollmentStatus" AS ENUM (
  'HELD', 'PENDING_PAYMENT', 'ACTIVE', 'COMPLETED', 'CANCELED', 'EXPIRED',
  'REFUND_PENDING', 'REFUNDED'
);
CREATE TYPE "EngagementStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELED');
CREATE TYPE "ScheduleChangeStatus" AS ENUM (
  'PROPOSED', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELED'
);

CREATE TABLE "local_identity_credentials" (
  "id" UUID NOT NULL,
  "identifier" VARCHAR(320) NOT NULL,
  "subject" VARCHAR(255) NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "deleted_at" TIMESTAMPTZ(6),
  CONSTRAINT "local_identity_credentials_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "local_identity_credentials_identifier_key" UNIQUE ("identifier"),
  CONSTRAINT "local_identity_credentials_subject_key" UNIQUE ("subject")
);

ALTER TABLE "slot_holds" ADD COLUMN "enrollment_id" UUID;
ALTER TABLE "bookings"
  ADD COLUMN "enrollment_id" UUID,
  ADD COLUMN "week_index" INTEGER,
  ADD COLUMN "day_ordinal" INTEGER;
ALTER TABLE "payment_orders" ADD COLUMN "enrollment_id" UUID;
ALTER TABLE "conversations" ADD COLUMN "engagement_id" UUID;

CREATE TABLE "package_enrollments" (
  "id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "trainer_profile_id" UUID NOT NULL,
  "status" "PackageEnrollmentStatus" NOT NULL DEFAULT 'HELD',
  "timezone" VARCHAR(64) NOT NULL,
  "week_starts_at" TIMESTAMPTZ(6) NOT NULL,
  "weeks" INTEGER NOT NULL DEFAULT 3,
  "days_per_week" INTEGER NOT NULL,
  "session_count" INTEGER NOT NULL,
  "session_minutes" INTEGER NOT NULL DEFAULT 60,
  "session_price_paise" INTEGER NOT NULL,
  "total_price_paise" INTEGER NOT NULL,
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "schedule" JSONB NOT NULL,
  "policy_version" VARCHAR(32) NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "hold_expires_at" TIMESTAMPTZ(6) NOT NULL,
  "confirmed_at" TIMESTAMPTZ(6),
  "completed_at" TIMESTAMPTZ(6),
  "canceled_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "deleted_at" TIMESTAMPTZ(6),
  CONSTRAINT "package_enrollments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "package_enrollments_idempotency_key_key" UNIQUE ("idempotency_key"),
  CONSTRAINT "package_enrollments_rule_check" CHECK (
    "weeks" = 3 AND
    "days_per_week" BETWEEN 3 AND 6 AND
    "session_count" = "days_per_week" * "weeks" AND
    "session_minutes" = 60 AND
    "session_price_paise" > 0 AND
    "total_price_paise" = "session_price_paise" * "session_count" AND
    "currency" = 'INR'
  )
);

CREATE TABLE "trainer_client_engagements" (
  "id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "trainer_profile_id" UUID NOT NULL,
  "enrollment_id" UUID NOT NULL,
  "status" "EngagementStatus" NOT NULL DEFAULT 'ACTIVE',
  "starts_at" TIMESTAMPTZ(6) NOT NULL,
  "ends_at" TIMESTAMPTZ(6) NOT NULL,
  "activated_at" TIMESTAMPTZ(6) NOT NULL,
  "ended_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "deleted_at" TIMESTAMPTZ(6),
  CONSTRAINT "trainer_client_engagements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "trainer_client_engagements_enrollment_id_key" UNIQUE ("enrollment_id"),
  CONSTRAINT "trainer_client_engagement_dates_check" CHECK ("ends_at" > "starts_at")
);

CREATE TABLE "schedule_change_requests" (
  "id" UUID NOT NULL,
  "booking_id" UUID NOT NULL,
  "proposed_slot_id" UUID NOT NULL,
  "requested_by" UUID NOT NULL,
  "responded_by" UUID,
  "status" "ScheduleChangeStatus" NOT NULL DEFAULT 'PROPOSED',
  "message" VARCHAR(500),
  "idempotency_key" VARCHAR(128) NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "responded_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "deleted_at" TIMESTAMPTZ(6),
  CONSTRAINT "schedule_change_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "schedule_change_requests_idempotency_key_key" UNIQUE ("idempotency_key")
);

CREATE UNIQUE INDEX "conversations_engagement_id_key" ON "conversations"("engagement_id");
CREATE INDEX "bookings_enrollment_id_week_index_day_ordinal_idx"
  ON "bookings"("enrollment_id", "week_index", "day_ordinal");
CREATE INDEX "package_enrollments_client_id_status_created_at_idx"
  ON "package_enrollments"("client_id", "status", "created_at");
CREATE INDEX "package_enrollments_trainer_profile_id_status_created_at_idx"
  ON "package_enrollments"("trainer_profile_id", "status", "created_at");
CREATE INDEX "trainer_client_engagements_client_id_status_ends_at_idx"
  ON "trainer_client_engagements"("client_id", "status", "ends_at");
CREATE INDEX "trainer_client_engagements_trainer_profile_id_status_ends_at_idx"
  ON "trainer_client_engagements"("trainer_profile_id", "status", "ends_at");
CREATE INDEX "schedule_change_requests_booking_id_status_created_at_idx"
  ON "schedule_change_requests"("booking_id", "status", "created_at");
CREATE UNIQUE INDEX "schedule_change_requests_one_proposed_per_booking"
  ON "schedule_change_requests"("booking_id") WHERE "status" = 'PROPOSED' AND "deleted_at" IS NULL;

ALTER TABLE "availability_templates"
  ADD CONSTRAINT "availability_templates_bounds_check" CHECK (
    "weekday" BETWEEN 0 AND 6 AND
    "start_minute" BETWEEN 0 AND 1439 AND
    "end_minute" BETWEEN 1 AND 1440 AND
    "end_minute" > "start_minute" AND
    "slot_minutes" BETWEEN 15 AND 180 AND
    "buffer_minutes" BETWEEN 0 AND 120
  );
ALTER TABLE "package_enrollments"
  ADD CONSTRAINT "package_enrollments_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "package_enrollments_trainer_profile_id_fkey" FOREIGN KEY ("trainer_profile_id") REFERENCES "trainer_profiles"("id") ON DELETE RESTRICT;
ALTER TABLE "trainer_client_engagements"
  ADD CONSTRAINT "trainer_client_engagements_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "package_enrollments"("id") ON DELETE RESTRICT;
ALTER TABLE "schedule_change_requests"
  ADD CONSTRAINT "schedule_change_requests_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "schedule_change_requests_proposed_slot_id_fkey" FOREIGN KEY ("proposed_slot_id") REFERENCES "slots"("id") ON DELETE RESTRICT;
ALTER TABLE "slot_holds"
  ADD CONSTRAINT "slot_holds_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "package_enrollments"("id") ON DELETE RESTRICT;
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "package_enrollments"("id") ON DELETE RESTRICT;
ALTER TABLE "payment_orders"
  ADD CONSTRAINT "payment_orders_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "package_enrollments"("id") ON DELETE RESTRICT;
ALTER TABLE "conversations"
  ADD CONSTRAINT "conversations_engagement_id_fkey" FOREIGN KEY ("engagement_id") REFERENCES "trainer_client_engagements"("id") ON DELETE RESTRICT;
