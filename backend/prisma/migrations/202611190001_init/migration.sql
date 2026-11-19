CREATE TYPE "user_role" AS ENUM ('citizen', 'driver', 'admin');

CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "user_role" NOT NULL DEFAULT 'citizen',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "trucks" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "license_plate" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "assigned_driver_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "trucks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "collection_routes" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "truck_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "collection_routes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "route_stops" (
    "id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    CONSTRAINT "route_stops_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tracking_sessions" (
    "id" UUID NOT NULL,
    "truck_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "route_id" UUID,
    "active_truck_id" UUID,
    "active_driver_id" UUID,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),
    CONSTRAINT "tracking_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "truck_positions" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "accuracy_m" DOUBLE PRECISION,
    "recorded_at" TIMESTAMP(3) NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "truck_positions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "trucks_code_key" ON "trucks"("code");
CREATE UNIQUE INDEX "trucks_license_plate_key" ON "trucks"("license_plate");
CREATE UNIQUE INDEX "trucks_assigned_driver_id_key" ON "trucks"("assigned_driver_id");
CREATE INDEX "collection_routes_region_active_idx" ON "collection_routes"("region", "active");
CREATE UNIQUE INDEX "route_stops_route_id_order_key" ON "route_stops"("route_id", "order");
CREATE INDEX "tracking_sessions_truck_id_ended_at_idx" ON "tracking_sessions"("truck_id", "ended_at");
CREATE INDEX "tracking_sessions_driver_id_ended_at_idx" ON "tracking_sessions"("driver_id", "ended_at");
CREATE INDEX "truck_positions_session_id_recorded_at_idx" ON "truck_positions"("session_id", "recorded_at" DESC);
CREATE UNIQUE INDEX "tracking_sessions_active_truck_id_key" ON "tracking_sessions"("active_truck_id");
CREATE UNIQUE INDEX "tracking_sessions_active_driver_id_key" ON "tracking_sessions"("active_driver_id");

ALTER TABLE "trucks" ADD CONSTRAINT "trucks_assigned_driver_id_fkey" FOREIGN KEY ("assigned_driver_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "collection_routes" ADD CONSTRAINT "collection_routes_truck_id_fkey" FOREIGN KEY ("truck_id") REFERENCES "trucks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "collection_routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tracking_sessions" ADD CONSTRAINT "tracking_sessions_truck_id_fkey" FOREIGN KEY ("truck_id") REFERENCES "trucks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tracking_sessions" ADD CONSTRAINT "tracking_sessions_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tracking_sessions" ADD CONSTRAINT "tracking_sessions_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "collection_routes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "truck_positions" ADD CONSTRAINT "truck_positions_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "tracking_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
