-- Sunday is a rest day; trainer inventory and packages use Monday-Saturday.
ALTER TABLE "availability_templates"
  ADD CONSTRAINT "availability_templates_monday_to_saturday"
  CHECK ("weekday" BETWEEN 1 AND 6);
