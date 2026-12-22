CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS automation_catalog(
 name text, version int, manifest jsonb NOT NULL, signature text NOT NULL,
 PRIMARY KEY(name,version));
CREATE TABLE IF NOT EXISTS sessions(
 session_id uuid PRIMARY KEY, version int NOT NULL DEFAULT 0, customer text NOT NULL,
 channel text NOT NULL, intent text NOT NULL, stage text NOT NULL, state jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS session_events(
 session_id uuid REFERENCES sessions, version int, event text NOT NULL, payload jsonb NOT NULL,
 occurred_at timestamptz DEFAULT now(), PRIMARY KEY(session_id,version));
CREATE TABLE IF NOT EXISTS idempotency_ledger(
 op_key text PRIMARY KEY, session_id uuid REFERENCES sessions, step text NOT NULL,
 status text NOT NULL, before_state jsonb NOT NULL, expected jsonb NOT NULL, actual jsonb,
 created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS outbox_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, session_id uuid REFERENCES sessions,
 kind text NOT NULL, payload jsonb NOT NULL, created_at timestamptz DEFAULT now(),
 processed_at timestamptz, UNIQUE(session_id,kind));
CREATE INDEX IF NOT EXISTS pending ON outbox_events(id) WHERE processed_at IS NULL;
CREATE TABLE IF NOT EXISTS lead_register(
 session_id uuid PRIMARY KEY REFERENCES sessions, customer text NOT NULL, decision text NOT NULL,
 score int NOT NULL, holdout boolean NOT NULL, consent_at timestamptz, suppressed_at timestamptz,
 callback_at timestamptz, owner text, due_at timestamptz, outcome text, revenue numeric(14,2));
CREATE TABLE IF NOT EXISTS repeat_contact_tracking(
 session_id uuid PRIMARY KEY REFERENCES sessions, customer text, intent text, channel text,
 verified_at timestamptz DEFAULT now(), repeated_at timestamptz, repeat_channel text);
CREATE INDEX IF NOT EXISTS recent ON repeat_contact_tracking(customer,intent,verified_at);
CREATE TABLE IF NOT EXISTS switches(intent text PRIMARY KEY, disabled boolean DEFAULT false);
CREATE TABLE IF NOT EXISTS defects(intent text, reason text, occurrences int DEFAULT 1,
 status text DEFAULT 'observing', PRIMARY KEY(intent,reason));
CREATE TABLE IF NOT EXISTS knowledge(id text PRIMARY KEY, article text, embedding vector(384));
CREATE TABLE IF NOT EXISTS sandbox_accounts(session_id uuid PRIMARY KEY REFERENCES sessions, data jsonb);

ALTER TABLE idempotency_ledger ADD COLUMN IF NOT EXISTS provider_evidence jsonb;
