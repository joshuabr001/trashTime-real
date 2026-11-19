CREATE TYPE "report_type" AS ENUM ('missed_collection', 'overflowing_bin', 'illegal_dumping', 'other');
CREATE TYPE "report_status" AS ENUM ('open', 'in_progress', 'resolved');

CREATE TABLE "resident_addresses" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "postal_code" VARCHAR(8) NOT NULL,
    "street" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "complement" TEXT,
    "neighborhood" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" VARCHAR(2) NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "resident_addresses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "reports" (
    "id" UUID NOT NULL,
    "protocol" TEXT NOT NULL,
    "request_id" UUID NOT NULL,
    "citizen_id" UUID NOT NULL,
    "type" "report_type" NOT NULL,
    "status" "report_status" NOT NULL DEFAULT 'open',
    "region" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "resident_addresses_user_id_key" ON "resident_addresses"("user_id");
CREATE UNIQUE INDEX "reports_protocol_key" ON "reports"("protocol");
CREATE UNIQUE INDEX "reports_request_id_key" ON "reports"("request_id");
CREATE INDEX "reports_citizen_id_created_at_idx" ON "reports"("citizen_id", "created_at" DESC);
CREATE INDEX "reports_status_created_at_idx" ON "reports"("status", "created_at" DESC);

ALTER TABLE "resident_addresses" ADD CONSTRAINT "resident_addresses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reports" ADD CONSTRAINT "reports_citizen_id_fkey" FOREIGN KEY ("citizen_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
