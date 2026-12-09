DROP VIEW invoice_balances;
DROP VIEW payment_balances;
DROP TRIGGER validate_fee_credit;
DROP TRIGGER validate_allocation;
DROP TRIGGER allocations_no_update;
DROP TRIGGER allocations_no_delete;
DROP INDEX invoice_allocations;
ALTER TABLE allocations RENAME TO old_allocations;

CREATE TABLE allocations (
  tenant TEXT NOT NULL, payment_id TEXT NOT NULL, invoice_id TEXT NOT NULL, student_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  FOREIGN KEY (tenant,payment_id,student_id) REFERENCES payments(tenant,id,student_id),
  FOREIGN KEY (tenant,invoice_id,student_id) REFERENCES invoices(tenant,id,student_id)
) STRICT;

INSERT INTO allocations SELECT * FROM old_allocations;
DROP TABLE old_allocations;
CREATE INDEX invoice_allocations ON allocations(tenant,invoice_id);
CREATE INDEX payment_allocations ON allocations(tenant,payment_id);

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



CREATE TRIGGER allocations_no_update BEFORE UPDATE ON allocations BEGIN SELECT RAISE(ABORT,'Allocations are immutable'); END;
CREATE TRIGGER allocations_no_delete BEFORE DELETE ON allocations BEGIN SELECT RAISE(ABORT,'Allocations are immutable'); END;

CREATE TRIGGER validate_allocation BEFORE INSERT ON allocations BEGIN
  SELECT CASE WHEN NEW.amount_paise > (
    SELECT amount_paise - allocated_paise FROM payment_balances
    WHERE tenant=NEW.tenant AND id=NEW.payment_id AND reversed_at IS NULL
  ) OR EXISTS (SELECT 1 FROM reversals WHERE tenant=NEW.tenant AND payment_id=NEW.payment_id)
  THEN RAISE(ABORT,'Allocation exceeds available payment') END;
  SELECT CASE WHEN NEW.amount_paise > (
    SELECT amount_paise-credit_paise-paid_paise FROM invoice_balances WHERE tenant=NEW.tenant AND id=NEW.invoice_id
  ) THEN RAISE(ABORT,'Allocation exceeds invoice balance') END;
END;

CREATE TRIGGER validate_fee_credit BEFORE INSERT ON fee_credits BEGIN
  SELECT CASE WHEN NEW.amount_paise > (
    SELECT amount_paise-credit_paise-paid_paise FROM invoice_balances WHERE tenant=NEW.tenant AND id=NEW.invoice_id
  ) THEN RAISE(ABORT,'Credit exceeds invoice balance') END;
END;

