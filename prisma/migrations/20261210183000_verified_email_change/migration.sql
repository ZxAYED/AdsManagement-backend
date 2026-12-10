ALTER TABLE "User"
  ADD COLUMN "pendingEmail" TEXT,
  ADD COLUMN "emailChangeDigest" TEXT,
  ADD COLUMN "emailChangeExpiresAt" TIMESTAMP(3),
  ADD COLUMN "emailChangeRequestedAt" TIMESTAMP(3);

-- Refuse rollout if existing addresses differ only by case.
CREATE UNIQUE INDEX "User_email_case_insensitive_key" ON "User" (lower("email"));

CREATE OR REPLACE FUNCTION "bump_user_session_version"() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."status" IS DISTINCT FROM OLD."status"
     OR NEW."password" IS DISTINCT FROM OLD."password" THEN
    NEW."sessionVersion" := OLD."sessionVersion" + 1;
  END IF;

  IF NEW."sessionVersion" IS DISTINCT FROM OLD."sessionVersion" THEN
    NEW."pendingEmail" := NULL;
    NEW."emailChangeDigest" := NULL;
    NEW."emailChangeExpiresAt" := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER "user_session_version_on_security_change" ON "User";
CREATE TRIGGER "user_session_version_on_security_change"
BEFORE UPDATE OF "status", "password", "sessionVersion" ON "User"
FOR EACH ROW EXECUTE FUNCTION "bump_user_session_version"();
