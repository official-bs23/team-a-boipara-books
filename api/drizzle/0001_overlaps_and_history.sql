-- Rules Drizzle cannot describe. btree_gist lets one constraint compare an id and a range of time.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
-- A shift covers its start but not its end, so back-to-back shifts are allowed.
ALTER TABLE roster_entries ADD CONSTRAINT ex_roster_entries_overlap
  EXCLUDE USING gist (employee_id WITH =, tstzrange(starts_at, ends_at) WITH &&);
--> statement-breakpoint
ALTER TABLE leave_requests ADD CONSTRAINT ex_leave_requests_overlap
  EXCLUDE USING gist (employee_id WITH =, daterange(start_on, end_on, '[]') WITH &&)
  WHERE (status IN ('pending', 'approved'));
--> statement-breakpoint
CREATE FUNCTION refuse_history_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% can only be added to', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER trg_enquiry_owner_history_append_only
  BEFORE UPDATE OR DELETE ON enquiry_owner_history
  FOR EACH ROW EXECUTE FUNCTION refuse_history_change();
--> statement-breakpoint
CREATE TRIGGER trg_audit_events_append_only
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION refuse_history_change();
