-- Migration 16: Add missing columns that the app uses but migrations didn't create

-- interactions: add started_at and notes columns
ALTER TABLE interactions ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;
ALTER TABLE interactions ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ;
ALTER TABLE interactions ADD COLUMN IF NOT EXISTS notes TEXT;

-- Also ensure started_at is used for sorting (app defaults to sorting by started_at)
CREATE INDEX IF NOT EXISTS idx_interactions_started_at ON interactions(started_at DESC);
