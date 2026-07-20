-- Denormalize immutable booking times so customer overlap protection can be
-- enforced transactionally without joining the slots table.
ALTER TABLE "bookings"
  ADD COLUMN "starts_at" TIMESTAMPTZ(6),
  ADD COLUMN "ends_at" TIMESTAMPTZ(6);

UPDATE "bookings" AS booking
SET "starts_at" = slot."starts_at", "ends_at" = slot."ends_at"
FROM "slots" AS slot
WHERE slot."id" = booking."slot_id";

ALTER TABLE "bookings"
  ALTER COLUMN "starts_at" SET NOT NULL,
  ALTER COLUMN "ends_at" SET NOT NULL,
  ADD CONSTRAINT "bookings_time_order" CHECK ("ends_at" > "starts_at");

CREATE INDEX "bookings_client_id_starts_at_ends_at_idx"
  ON "bookings"("client_id", "starts_at", "ends_at");

-- A trigger can be installed even when historical sandbox data already has
-- overlaps. It prevents every new overlap and serializes concurrent writes.
CREATE FUNCTION prevent_client_booking_overlap() RETURNS trigger AS $$
BEGIN
  IF NEW."deleted_at" IS NOT NULL OR NEW."status" NOT IN (
    'PENDING_PAYMENT', 'CONFIRMED', 'RESCHEDULE_REQUESTED'
  ) THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(NEW."client_id"::text, 0));

  IF EXISTS (
    SELECT 1
    FROM "bookings" AS existing
    WHERE existing."client_id" = NEW."client_id"
      AND existing."id" <> NEW."id"
      AND existing."deleted_at" IS NULL
      AND existing."status" IN ('PENDING_PAYMENT', 'CONFIRMED', 'RESCHEDULE_REQUESTED')
      AND existing."starts_at" < NEW."ends_at"
      AND existing."ends_at" > NEW."starts_at"
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23P01',
      MESSAGE = 'CLIENT_SCHEDULE_CONFLICT';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "bookings_prevent_client_overlap"
BEFORE INSERT OR UPDATE OF "client_id", "starts_at", "ends_at", "status", "deleted_at"
ON "bookings"
FOR EACH ROW EXECUTE FUNCTION prevent_client_booking_overlap();
