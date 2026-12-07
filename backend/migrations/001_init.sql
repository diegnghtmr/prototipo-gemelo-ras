-- Stage-zero schema. Works on plain PostgreSQL; TimescaleDB is used when available.

CREATE TABLE IF NOT EXISTS raw_message (
    id          bigserial PRIMARY KEY,
    received_at timestamptz NOT NULL,
    source      text NOT NULL,
    topic       text NOT NULL,
    payload     text NOT NULL,
    status      text NOT NULL CHECK (status IN ('valid', 'quarantine')),
    error       text
);
CREATE INDEX IF NOT EXISTS raw_message_source_received_idx ON raw_message (source, received_at DESC);
CREATE INDEX IF NOT EXISTS raw_message_status_idx ON raw_message (status, id DESC);

CREATE TABLE IF NOT EXISTS station (
    key          text PRIMARY KEY,
    source       text NOT NULL,
    productive_unit text NOT NULL,
    pond         text NOT NULL,
    topic        text NOT NULL,
    first_seen   timestamptz NOT NULL,
    last_seen    timestamptz NOT NULL,
    configured   boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS variable (
    key  text PRIMARY KEY,
    name text NOT NULL,
    unit text
);
INSERT INTO variable (key, name, unit) VALUES
    ('oxd', 'Oxígeno disuelto', 'mg/L'),
    ('t_agua', 'Temperatura del agua', '°C'),
    ('t_amb', 'Temperatura ambiente', '°C'),
    ('ph', 'pH', 'pH'),
    ('turbidez', 'Turbidez', 'NTU')
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS reading (
    time           timestamptz NOT NULL,
    received_at    timestamptz NOT NULL,
    source         text NOT NULL,
    station_key    text NOT NULL,
    variable       text NOT NULL,
    value          double precision NOT NULL,
    unit           text,
    raw_message_id bigint
);

-- Hypertable only when the TimescaleDB extension is available.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'timescaledb') THEN
        CREATE EXTENSION IF NOT EXISTS timescaledb;
        PERFORM create_hypertable('reading', 'time', if_not_exists => TRUE, migrate_data => TRUE);
    END IF;
END
$$;

-- A reading is unique per source, station, variable and instant (retransmissions and
-- re-imports do not duplicate it). Includes "time", so it is valid on a hypertable.
CREATE UNIQUE INDEX IF NOT EXISTS reading_unique_idx
    ON reading (source, station_key, variable, time);
CREATE INDEX IF NOT EXISTS reading_station_time_idx ON reading (station_key, variable, time DESC);
CREATE INDEX IF NOT EXISTS reading_raw_idx ON reading (raw_message_id);

-- Heartbeat written by the ingest services so the API can report "connected".
CREATE TABLE IF NOT EXISTS ingest_status (
    source     text PRIMARY KEY,
    connected  boolean NOT NULL,
    updated_at timestamptz NOT NULL
);
