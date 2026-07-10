-- Migration 17: Enable realtime for all tables
-- This allows the app to receive live updates via Supabase Realtime

-- Enable realtime for all tables that the app subscribes to
ALTER PUBLICATION supabase_realtime ADD TABLE companies;
ALTER PUBLICATION supabase_realtime ADD TABLE leads;
ALTER PUBLICATION supabase_realtime ADD TABLE interactions;
ALTER PUBLICATION supabase_realtime ADD TABLE campaigns;
ALTER PUBLICATION supabase_realtime ADD TABLE follow_up_tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE client_contacts;
ALTER PUBLICATION supabase_realtime ADD TABLE profiles;
