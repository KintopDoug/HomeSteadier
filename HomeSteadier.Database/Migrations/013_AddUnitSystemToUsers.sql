-- The user's preferred measurement units. Stored geometry stays in metres; this only affects display.
ALTER TABLE "users" ADD COLUMN "unit_system" VARCHAR(10) NOT NULL DEFAULT 'imperial'
    CONSTRAINT "ck_users_unit_system" CHECK ("unit_system" IN ('imperial', 'metric'));
