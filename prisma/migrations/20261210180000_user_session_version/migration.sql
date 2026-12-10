ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- Change the version even when account status or password is changed outside the API.
CREATE FUNCTION "bump_user_session_version"() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."status" IS DISTINCT FROM OLD."status"
     OR NEW."password" IS DISTINCT FROM OLD."password" THEN
    NEW."sessionVersion" := OLD."sessionVersion" + 1;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "user_session_version_on_security_change"
BEFORE UPDATE OF "status", "password" ON "User"
FOR EACH ROW EXECUTE FUNCTION "bump_user_session_version"();
