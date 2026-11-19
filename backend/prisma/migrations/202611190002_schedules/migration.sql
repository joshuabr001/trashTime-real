CREATE TABLE "collection_schedules" (
    "id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "weekday" INTEGER NOT NULL,
    "start_time" VARCHAR(5) NOT NULL,
    "end_time" VARCHAR(5) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "collection_schedules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "collection_schedules_route_id_weekday_key" ON "collection_schedules"("route_id", "weekday");
ALTER TABLE "collection_schedules" ADD CONSTRAINT "collection_schedules_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "collection_routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
