-- Garden layout planner storage. All geometry is in metres.
-- Existing garden_bed rows are throwaway; clear them explicitly (children first) rather than
-- relying on ON DELETE CASCADE.
DELETE FROM "garden_bed_crops";
DELETE FROM "garden_bed";

CREATE TABLE IF NOT EXISTS "gardens" (
    "id" SERIAL PRIMARY KEY,
    "farm_id" INTEGER NOT NULL REFERENCES "farms"("id"),
    "name" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "ix_gardens_farm_id" ON "gardens"("farm_id");

-- A bed's crop links must be removed explicitly; deleting a bed that still has links is an error.
ALTER TABLE "garden_bed_crops" DROP CONSTRAINT "garden_bed_crops_garden_bed_id_fkey";
ALTER TABLE "garden_bed_crops" ADD CONSTRAINT "garden_bed_crops_garden_bed_id_fkey"
    FOREIGN KEY ("garden_bed_id") REFERENCES "garden_bed"("id") ON DELETE RESTRICT;

ALTER TABLE "garden_bed" DROP COLUMN "length";
ALTER TABLE "garden_bed" DROP COLUMN "width";

ALTER TABLE "garden_bed" ADD COLUMN "garden_id" INTEGER NOT NULL REFERENCES "gardens"("id");
ALTER TABLE "garden_bed" ADD COLUMN "shape_type" VARCHAR(20) NOT NULL
    CONSTRAINT "ck_garden_bed_shape_type" CHECK ("shape_type" IN ('rectangle', 'circle', 'polygon'));
ALTER TABLE "garden_bed" ADD COLUMN "geometry" JSONB NOT NULL;
ALTER TABLE "garden_bed" ADD COLUMN "position_x" NUMERIC(10,3) NOT NULL DEFAULT 0;
ALTER TABLE "garden_bed" ADD COLUMN "position_y" NUMERIC(10,3) NOT NULL DEFAULT 0;
ALTER TABLE "garden_bed" ADD COLUMN "rotation_deg" NUMERIC(6,3) NOT NULL DEFAULT 0;
ALTER TABLE "garden_bed" ADD COLUMN "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "garden_bed" ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS "ix_garden_bed_garden_id" ON "garden_bed"("garden_id");
