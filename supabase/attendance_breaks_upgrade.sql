-- =============================================================================
-- Attendance Break Tracking Upgrade for Rakvih HRMS Portal
-- Run this once in your Supabase SQL Editor to store itemized break logs
-- (Afternoon/Lunch, Evening, Morning, Other) with comments and durations.
-- =============================================================================

ALTER TABLE public.attendance
  ADD COLUMN IF NOT EXISTS breaks jsonb NOT NULL DEFAULT '[]'::jsonb;
