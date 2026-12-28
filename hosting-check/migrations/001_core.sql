CREATE TABLE institutes (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, tagline TEXT NOT NULL,
  timezone TEXT NOT NULL, currency TEXT NOT NULL DEFAULT 'INR', accent TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '', session_start INTEGER NOT NULL DEFAULT 4 CHECK(session_start BETWEEN 1 AND 12)
) STRICT;

CREATE TABLE users (
  tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL, name TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE, password TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('owner','faculty','student','parent','accountant','receptionist')),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  PRIMARY KEY (tenant,id)
) STRICT;

CREATE TABLE auth_sessions (
  token_hash TEXT PRIMARY KEY, tenant TEXT NOT NULL, user_id TEXT NOT NULL,
  expires INTEGER NOT NULL,
  FOREIGN KEY (tenant,user_id) REFERENCES users(tenant,id)
) STRICT;
CREATE INDEX auth_session_expiry ON auth_sessions(expires);

CREATE TABLE catalogue (
  tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('class','board','subject','session','branch','room')),
  name TEXT NOT NULL COLLATE NOCASE,
  PRIMARY KEY (tenant,id), UNIQUE(tenant,kind,name)
) STRICT;

CREATE TABLE students (
  tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL, number TEXT NOT NULL,
  name TEXT NOT NULL, dob TEXT, email TEXT COLLATE NOCASE, phone TEXT NOT NULL DEFAULT '',
  guardian TEXT NOT NULL DEFAULT '', guardian_phone TEXT NOT NULL DEFAULT '',
  class_id TEXT NOT NULL, board_id TEXT NOT NULL, session_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('active','suspended','withdrawn','completed')),
  admitted_on TEXT NOT NULL, user_id TEXT,
  PRIMARY KEY (tenant,id), UNIQUE(tenant,number), UNIQUE(tenant,user_id), UNIQUE(tenant,email),
  FOREIGN KEY (tenant,user_id) REFERENCES users(tenant,id),
  FOREIGN KEY (tenant,class_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,board_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,session_id) REFERENCES catalogue(tenant,id)
) STRICT;

CREATE TABLE parent_links (
  tenant TEXT NOT NULL, parent_id TEXT NOT NULL, student_id TEXT NOT NULL,
  PRIMARY KEY (tenant,parent_id,student_id),
  FOREIGN KEY (tenant,parent_id) REFERENCES users(tenant,id),
  FOREIGN KEY (tenant,student_id) REFERENCES students(tenant,id)
) STRICT;

CREATE TABLE batches (
  tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE,
  class_id TEXT NOT NULL, subject_id TEXT NOT NULL, teacher_id TEXT,
  branch_id TEXT NOT NULL, session_id TEXT NOT NULL, capacity INTEGER NOT NULL CHECK(capacity > 0),
  fee_paise INTEGER NOT NULL CHECK(fee_paise >= 0), starts_on TEXT NOT NULL, ends_on TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  CHECK(ends_on >= starts_on),
  PRIMARY KEY (tenant,id), UNIQUE(tenant,session_id,branch_id,name),
  FOREIGN KEY (tenant,class_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,subject_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,teacher_id) REFERENCES users(tenant,id),
  FOREIGN KEY (tenant,branch_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,session_id) REFERENCES catalogue(tenant,id)
) STRICT;

CREATE TABLE admissions (
  tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL, name TEXT NOT NULL,
  dob TEXT, email TEXT COLLATE NOCASE, phone TEXT NOT NULL, guardian TEXT NOT NULL,
  guardian_phone TEXT NOT NULL, class_id TEXT NOT NULL, board_id TEXT NOT NULL, session_id TEXT NOT NULL,
  batch_id TEXT, consent INTEGER NOT NULL CHECK(consent IN (0,1)),
  status TEXT NOT NULL CHECK(status IN ('pending','correction','rejected','approved')),
  note TEXT NOT NULL DEFAULT '', student_id TEXT, created_at TEXT NOT NULL,
  PRIMARY KEY(tenant,id), UNIQUE(tenant,student_id),
  FOREIGN KEY (tenant,class_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,board_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,session_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,batch_id) REFERENCES batches(tenant,id),
  FOREIGN KEY (tenant,student_id) REFERENCES students(tenant,id)
) STRICT;

CREATE TABLE enrolments (
  tenant TEXT NOT NULL, student_id TEXT NOT NULL, batch_id TEXT NOT NULL,
  starts_on TEXT NOT NULL, ends_on TEXT CHECK(ends_on IS NULL OR ends_on > starts_on),
  PRIMARY KEY(tenant,student_id,batch_id,starts_on),
  FOREIGN KEY (tenant,student_id) REFERENCES students(tenant,id),
  FOREIGN KEY (tenant,batch_id) REFERENCES batches(tenant,id)
) STRICT;
CREATE UNIQUE INDEX current_enrolment ON enrolments(tenant,student_id,batch_id) WHERE ends_on IS NULL;
CREATE INDEX batch_roster ON enrolments(tenant,batch_id,starts_on,ends_on);

CREATE TABLE class_sessions (
  tenant TEXT NOT NULL, id TEXT NOT NULL, batch_id TEXT NOT NULL, teacher_id TEXT, room_id TEXT,
  date TEXT NOT NULL, starts TEXT NOT NULL, ends TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('scheduled','cancelled')),
  label TEXT NOT NULL DEFAULT '', CHECK(ends > starts),
  PRIMARY KEY(tenant,id),
  FOREIGN KEY (tenant,batch_id) REFERENCES batches(tenant,id),
  FOREIGN KEY (tenant,teacher_id) REFERENCES users(tenant,id),
  FOREIGN KEY (tenant,room_id) REFERENCES catalogue(tenant,id)
) STRICT;
CREATE INDEX session_date ON class_sessions(tenant,date,starts);

CREATE TABLE attendance (
  tenant TEXT NOT NULL, session_id TEXT NOT NULL, student_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('present','absent','late','excused')),
  marked_by TEXT NOT NULL, updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant,session_id,student_id),
  FOREIGN KEY (tenant,session_id) REFERENCES class_sessions(tenant,id),
  FOREIGN KEY (tenant,student_id) REFERENCES students(tenant,id),
  FOREIGN KEY (tenant,marked_by) REFERENCES users(tenant,id)
) STRICT;

CREATE TABLE invoices (
  tenant TEXT NOT NULL, id TEXT NOT NULL, student_id TEXT NOT NULL, batch_id TEXT NOT NULL,
  period TEXT NOT NULL, amount_paise INTEGER NOT NULL CHECK(amount_paise > 0), created_at TEXT NOT NULL,
  PRIMARY KEY(tenant,id), UNIQUE(tenant,student_id,batch_id,period), UNIQUE(tenant,id,student_id),
  FOREIGN KEY (tenant,student_id) REFERENCES students(tenant,id),
  FOREIGN KEY (tenant,batch_id) REFERENCES batches(tenant,id)
) STRICT;

CREATE TABLE payments (
  tenant TEXT NOT NULL, id TEXT NOT NULL, student_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0), received_on TEXT NOT NULL,
  method TEXT NOT NULL CHECK(method IN ('Cash','UPI','Bank transfer','Debit card','Credit card','Cheque','Other')),
  reference TEXT, receipt_number TEXT NOT NULL, verification TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL, recorded_by TEXT NOT NULL, created_at TEXT NOT NULL, balance_after_paise INTEGER NOT NULL CHECK(balance_after_paise >= 0),
  PRIMARY KEY(tenant,id), UNIQUE(tenant,id,student_id), UNIQUE(tenant,receipt_number), UNIQUE(tenant,idempotency_key),
  FOREIGN KEY (tenant,student_id) REFERENCES students(tenant,id),
  FOREIGN KEY (tenant,recorded_by) REFERENCES users(tenant,id)
) STRICT;
CREATE UNIQUE INDEX payment_reference ON payments(tenant,method,reference) WHERE reference IS NOT NULL;
CREATE INDEX student_payments ON payments(tenant,student_id,received_on);

CREATE TABLE reversals (
  tenant TEXT NOT NULL, payment_id TEXT NOT NULL, reason TEXT NOT NULL,
  recorded_by TEXT NOT NULL, created_at TEXT NOT NULL,
  PRIMARY KEY(tenant,payment_id),
  FOREIGN KEY (tenant,payment_id) REFERENCES payments(tenant,id),
  FOREIGN KEY (tenant,recorded_by) REFERENCES users(tenant,id)
) STRICT;

CREATE TABLE allocations (
  tenant TEXT NOT NULL, payment_id TEXT NOT NULL, invoice_id TEXT NOT NULL, student_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  PRIMARY KEY(tenant,payment_id,invoice_id),
  FOREIGN KEY (tenant,payment_id,student_id) REFERENCES payments(tenant,id,student_id),
  FOREIGN KEY (tenant,invoice_id,student_id) REFERENCES invoices(tenant,id,student_id)
) STRICT;
CREATE INDEX invoice_allocations ON allocations(tenant,invoice_id);

CREATE TABLE fee_credits (
  tenant TEXT NOT NULL, id TEXT NOT NULL, invoice_id TEXT NOT NULL, reason TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  recorded_by TEXT NOT NULL, created_at TEXT NOT NULL,
  PRIMARY KEY(tenant,id),
  FOREIGN KEY (tenant,invoice_id) REFERENCES invoices(tenant,id),
  FOREIGN KEY (tenant,recorded_by) REFERENCES users(tenant,id)
) STRICT;

CREATE TABLE expenses (
  tenant TEXT NOT NULL, id TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0), paid_on TEXT NOT NULL, recorded_by TEXT NOT NULL,
  PRIMARY KEY(tenant,id), FOREIGN KEY (tenant,recorded_by) REFERENCES users(tenant,id)
) STRICT;

CREATE TABLE notices (
  tenant TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
  audience TEXT NOT NULL CHECK(audience IN ('all','parent','student','faculty')),
  author_id TEXT NOT NULL, created_at TEXT NOT NULL,
  PRIMARY KEY(tenant,id), FOREIGN KEY (tenant,author_id) REFERENCES users(tenant,id)
) STRICT;

CREATE TABLE audit (
  sequence INTEGER PRIMARY KEY, tenant TEXT NOT NULL, actor_id TEXT NOT NULL,
  action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
  message TEXT NOT NULL, detail TEXT NOT NULL, created_at TEXT NOT NULL,
  FOREIGN KEY (tenant,actor_id) REFERENCES users(tenant,id)
) STRICT;
CREATE INDEX audit_recent ON audit(tenant,sequence DESC);

CREATE TABLE counters (
  tenant TEXT NOT NULL REFERENCES institutes(id), name TEXT NOT NULL, value INTEGER NOT NULL,
  PRIMARY KEY(tenant,name)
) STRICT;

CREATE VIEW invoice_balances AS
SELECT i.*,
  COALESCE((SELECT SUM(c.amount_paise) FROM fee_credits c WHERE c.tenant=i.tenant AND c.invoice_id=i.id),0) AS credit_paise,
  COALESCE((SELECT SUM(a.amount_paise) FROM allocations a LEFT JOIN reversals r
    ON r.tenant=a.tenant AND r.payment_id=a.payment_id
    WHERE a.tenant=i.tenant AND a.invoice_id=i.id AND r.payment_id IS NULL),0) AS paid_paise
FROM invoices i;

CREATE VIEW payment_balances AS
SELECT p.*, r.created_at AS reversed_at, COALESCE((SELECT SUM(a.amount_paise)
  FROM allocations a WHERE a.tenant=p.tenant AND a.payment_id=p.id),0) AS allocated_paise
FROM payments p LEFT JOIN reversals r ON r.tenant=p.tenant AND r.payment_id=p.id;

CREATE VIEW student_access AS
SELECT tenant, user_id, id AS student_id FROM students WHERE user_id IS NOT NULL
UNION ALL SELECT tenant,parent_id,student_id FROM parent_links;
