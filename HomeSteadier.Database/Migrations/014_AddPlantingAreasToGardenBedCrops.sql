-- garden_bed_crops becomes "planting areas": a crop planted in a region of a bed.
-- Existing link rows have no geometry and no UI ever created them, so they are deleted.
DELETE FROM "garden_bed_crops";

ALTER TABLE "garden_bed_crops" ADD COLUMN "shape_type" VARCHAR(20) NOT NULL
    CONSTRAINT "ck_garden_bed_crops_shape_type" CHECK ("shape_type" IN ('rectangle', 'polygon'));
-- Bed-local metres (origin = bed centre / bed vertex frame). Rectangle: width, length, x, y (centre).
-- Polygon: vertices.
ALTER TABLE "garden_bed_crops" ADD COLUMN "geometry" JSONB NOT NULL;
ALTER TABLE "garden_bed_crops" ADD COLUMN "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "garden_bed_crops" ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
