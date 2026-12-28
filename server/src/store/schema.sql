CREATE TABLE IF NOT EXISTS countries (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  currency TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS exchange_rates (
  currency TEXT PRIMARY KEY,
  per_usd REAL NOT NULL CHECK (per_usd > 0),
  as_of TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS employees (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  country_code TEXT NOT NULL REFERENCES countries (code),
  department TEXT NOT NULL,
  role TEXT NOT NULL,
  level TEXT NOT NULL,
  left_on TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS salary_entries (
  id INTEGER PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES employees (id),
  kind TEXT NOT NULL CHECK (kind IN ('start', 'raise', 'correction')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  effective_on TEXT NOT NULL,
  reason TEXT NOT NULL,
  corrects_id INTEGER UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  CHECK ((kind = 'correction') = (corrects_id IS NOT NULL)),
  UNIQUE (id, employee_id),
  -- A correction can only point to an entry of the same person.
  FOREIGN KEY (corrects_id, employee_id) REFERENCES salary_entries (id, employee_id)
) STRICT;

CREATE INDEX IF NOT EXISTS salary_entries_by_employee ON salary_entries (employee_id);
CREATE UNIQUE INDEX IF NOT EXISTS one_start_per_employee
  ON salary_entries (employee_id) WHERE kind = 'start';

CREATE TRIGGER IF NOT EXISTS salary_entries_no_update BEFORE UPDATE ON salary_entries
BEGIN
  SELECT RAISE(ABORT, 'Salary entries are never changed. Add a correction instead.');
END;

CREATE TRIGGER IF NOT EXISTS salary_entries_no_delete BEFORE DELETE ON salary_entries
BEGIN
  SELECT RAISE(ABORT, 'Salary entries are never deleted.');
END;

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  fair_pay_limit_percent INTEGER NOT NULL DEFAULT 20,
  no_raise_months INTEGER NOT NULL DEFAULT 18,
  totals_currency TEXT NOT NULL DEFAULT 'USD'
) STRICT;

INSERT OR IGNORE INTO settings (id) VALUES (1);

INSERT OR IGNORE INTO countries (code, name, currency) VALUES
  ('IN', 'India', 'INR'),
  ('DE', 'Germany', 'EUR'),
  ('US', 'United States', 'USD'),
  ('GB', 'United Kingdom', 'GBP'),
  ('JP', 'Japan', 'JPY'),
  ('BR', 'Brazil', 'BRL');

-- Fixed on purpose, see docs/requirements.md. Source: frankfurter.dev
INSERT OR IGNORE INTO exchange_rates (currency, per_usd, as_of) VALUES
  ('USD', 1, '2026-12-28'),
  ('EUR', 0.93659, '2026-12-28'),
  ('GBP', 0.78241, '2026-12-28'),
  ('INR', 93.5, '2026-12-28'),
  ('JPY', 162.57, '2026-12-28'),
  ('BRL', 5.6777, '2026-12-28');
