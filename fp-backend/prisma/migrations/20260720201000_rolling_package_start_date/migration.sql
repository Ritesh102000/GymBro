-- Package windows may start Monday through Saturday and run for 21 days.
ALTER TABLE "package_enrollments"
  RENAME COLUMN "week_starts_at" TO "starts_on";
