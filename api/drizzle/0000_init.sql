CREATE TABLE "attendance" (
	"id" uuid PRIMARY KEY NOT NULL,
	"employee_id" uuid NOT NULL,
	"work_date" date NOT NULL,
	"check_in_at" timestamp with time zone NOT NULL,
	"check_out_at" timestamp with time zone,
	CONSTRAINT "uq_attendance_employee_id_work_date" UNIQUE("employee_id","work_date"),
	CONSTRAINT "ck_attendance_times" CHECK ("attendance"."check_out_at" >= "attendance"."check_in_at")
);
--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"actor_id" uuid NOT NULL,
	"entity" text NOT NULL,
	"entity_id" uuid,
	"action" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contacts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"customer_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"note" text NOT NULL,
	"by_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "ck_contacts_kind" CHECK ("contacts"."kind" in ('call', 'visit', 'email', 'book_fair'))
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"address" text,
	"contact_person" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "ck_customers_type" CHECK ("customers"."type" in ('school', 'shop', 'person'))
);
--> statement-breakpoint
CREATE TABLE "employees" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"department" text NOT NULL,
	"role" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"trained_for_schools" boolean DEFAULT false NOT NULL,
	"yearly_leave_days" integer DEFAULT 20 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "ck_employees_role" CHECK ("employees"."role" in ('owner', 'manager', 'salesperson', 'staff')),
	CONSTRAINT "ck_employees_trained_is_salesperson" CHECK (not "employees"."trained_for_schools" or "employees"."role" = 'salesperson'),
	CONSTRAINT "ck_employees_yearly_leave_days" CHECK ("employees"."yearly_leave_days" between 0 and 40)
);
--> statement-breakpoint
CREATE TABLE "enquiries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"customer_id" uuid NOT NULL,
	"title" text NOT NULL,
	"estimated_value" integer NOT NULL,
	"source" text NOT NULL,
	"stage" text DEFAULT 'new' NOT NULL,
	"owner_id" uuid,
	"waiting" boolean DEFAULT false NOT NULL,
	"lost_reason" text,
	"lost_note" text,
	"closed_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "ck_enquiries_stage" CHECK ("enquiries"."stage" in ('new', 'quotation', 'won', 'lost')),
	CONSTRAINT "ck_enquiries_source" CHECK ("enquiries"."source" in ('shop', 'phone', 'online', 'book_fair')),
	CONSTRAINT "ck_enquiries_estimated_value" CHECK ("enquiries"."estimated_value" >= 0),
	CONSTRAINT "ck_enquiries_owner_or_waiting" CHECK (case when "enquiries"."stage" in ('new', 'quotation') then "enquiries"."waiting" = ("enquiries"."owner_id" is null) else not "enquiries"."waiting" end),
	CONSTRAINT "ck_enquiries_closed_at" CHECK (("enquiries"."stage" in ('won', 'lost')) = ("enquiries"."closed_at" is not null)),
	CONSTRAINT "ck_enquiries_lost_reason" CHECK (("enquiries"."stage" = 'lost') = ("enquiries"."lost_reason" is not null)),
	CONSTRAINT "ck_enquiries_lost_reason_known" CHECK ("enquiries"."lost_reason" in ('price', 'bought_elsewhere', 'no_response', 'not_available', 'other')),
	CONSTRAINT "ck_enquiries_lost_note" CHECK ("enquiries"."lost_reason" is distinct from 'other' or length(trim(coalesce("enquiries"."lost_note", ''))) > 0)
);
--> statement-breakpoint
CREATE TABLE "enquiry_owner_history" (
	"id" uuid PRIMARY KEY NOT NULL,
	"enquiry_id" uuid NOT NULL,
	"from_owner_id" uuid,
	"to_owner_id" uuid,
	"reason" text NOT NULL,
	"actor_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "ck_enquiry_owner_history_reason" CHECK ("enquiry_owner_history"."reason" in ('created', 'book_fair', 'leave_approved', 'cap_reached', 'owner_on_leave', 'check_in', 'manual'))
);
--> statement-breakpoint
CREATE TABLE "follow_ups" (
	"id" uuid PRIMARY KEY NOT NULL,
	"enquiry_id" uuid NOT NULL,
	"owner_id" uuid,
	"due_on" date NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"outcome" text,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "ck_follow_ups_status" CHECK ("follow_ups"."status" in ('pending', 'done', 'moved', 'closed'))
);
--> statement-breakpoint
CREATE TABLE "leave_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"employee_id" uuid NOT NULL,
	"start_on" date NOT NULL,
	"end_on" date NOT NULL,
	"days" integer NOT NULL,
	"days_taken" integer,
	"reason" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"note" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "ck_leave_requests_status" CHECK ("leave_requests"."status" in ('pending', 'approved', 'refused', 'cancelled')),
	CONSTRAINT "ck_leave_requests_dates" CHECK ("leave_requests"."end_on" >= "leave_requests"."start_on"),
	CONSTRAINT "ck_leave_requests_days" CHECK ("leave_requests"."days" > 0)
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY NOT NULL,
	"recipient_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "ck_notifications_kind" CHECK ("notifications"."kind" in ('order_moved', 'book_fair_enquiry', 'orders_waiting', 'leave_decided', 'leave_requested'))
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY NOT NULL,
	"employee_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "uq_refresh_tokens_token_hash" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "roster_entries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"employee_id" uuid NOT NULL,
	"work_date" date NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"place" text NOT NULL,
	"created_by" uuid NOT NULL,
	CONSTRAINT "ck_roster_entries_place" CHECK ("roster_entries"."place" in ('shop', 'book_fair_stall')),
	CONSTRAINT "ck_roster_entries_times" CHECK ("roster_entries"."ends_at" > "roster_entries"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" integer NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_id_employees_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_by_id_employees_id_fk" FOREIGN KEY ("by_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_owner_id_employees_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_created_by_employees_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiry_owner_history" ADD CONSTRAINT "enquiry_owner_history_enquiry_id_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "public"."enquiries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiry_owner_history" ADD CONSTRAINT "enquiry_owner_history_from_owner_id_employees_id_fk" FOREIGN KEY ("from_owner_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiry_owner_history" ADD CONSTRAINT "enquiry_owner_history_to_owner_id_employees_id_fk" FOREIGN KEY ("to_owner_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiry_owner_history" ADD CONSTRAINT "enquiry_owner_history_actor_id_employees_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_enquiry_id_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "public"."enquiries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_owner_id_employees_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_decided_by_employees_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_employees_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_entries" ADD CONSTRAINT "roster_entries_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_entries" ADD CONSTRAINT "roster_entries_created_by_employees_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_attendance_work_date" ON "attendance" USING btree ("work_date");--> statement-breakpoint
CREATE INDEX "idx_audit_events_entity_entity_id_at" ON "audit_events" USING btree ("entity","entity_id","at");--> statement-breakpoint
CREATE INDEX "idx_contacts_customer_id_at" ON "contacts" USING btree ("customer_id","at");--> statement-breakpoint
CREATE INDEX "idx_customers_type" ON "customers" USING btree ("type");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_employees_email" ON "employees" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "idx_enquiries_owner_id_stage" ON "enquiries" USING btree ("owner_id","stage");--> statement-breakpoint
CREATE INDEX "idx_enquiries_customer_id" ON "enquiries" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_enquiries_closed_at" ON "enquiries" USING btree ("closed_at");--> statement-breakpoint
CREATE INDEX "idx_enquiries_waiting" ON "enquiries" USING btree ("created_at") WHERE "enquiries"."waiting";--> statement-breakpoint
CREATE INDEX "idx_enquiry_owner_history_enquiry_id_at" ON "enquiry_owner_history" USING btree ("enquiry_id","at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_follow_ups_one_pending" ON "follow_ups" USING btree ("enquiry_id") WHERE "follow_ups"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "idx_follow_ups_due_on" ON "follow_ups" USING btree ("due_on") WHERE "follow_ups"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "idx_leave_requests_employee_id_status" ON "leave_requests" USING btree ("employee_id","status");--> statement-breakpoint
CREATE INDEX "idx_notifications_recipient_id_created_at" ON "notifications" USING btree ("recipient_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_refresh_tokens_family_id" ON "refresh_tokens" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX "idx_refresh_tokens_employee_id" ON "refresh_tokens" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "idx_roster_entries_work_date" ON "roster_entries" USING btree ("work_date");