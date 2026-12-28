CREATE TRIGGER payments_no_update BEFORE UPDATE ON payments BEGIN SELECT RAISE(ABORT,'Payment records are immutable'); END;
CREATE TRIGGER payments_no_delete BEFORE DELETE ON payments BEGIN SELECT RAISE(ABORT,'Payment records are immutable'); END;
CREATE TRIGGER invoices_no_update BEFORE UPDATE ON invoices BEGIN SELECT RAISE(ABORT,'Invoices are immutable'); END;
CREATE TRIGGER invoices_no_delete BEFORE DELETE ON invoices BEGIN SELECT RAISE(ABORT,'Invoices are immutable'); END;
CREATE TRIGGER reversals_no_update BEFORE UPDATE ON reversals BEGIN SELECT RAISE(ABORT,'Reversals are immutable'); END;
CREATE TRIGGER reversals_no_delete BEFORE DELETE ON reversals BEGIN SELECT RAISE(ABORT,'Reversals are immutable'); END;
CREATE TRIGGER allocations_no_update BEFORE UPDATE ON allocations BEGIN SELECT RAISE(ABORT,'Allocations are immutable'); END;
CREATE TRIGGER allocations_no_delete BEFORE DELETE ON allocations BEGIN SELECT RAISE(ABORT,'Allocations are immutable'); END;
CREATE TRIGGER credits_no_update BEFORE UPDATE ON fee_credits BEGIN SELECT RAISE(ABORT,'Fee credits are immutable'); END;
CREATE TRIGGER credits_no_delete BEFORE DELETE ON fee_credits BEGIN SELECT RAISE(ABORT,'Fee credits are immutable'); END;
CREATE TRIGGER expenses_no_update BEFORE UPDATE ON expenses BEGIN SELECT RAISE(ABORT,'Expenses are immutable'); END;
CREATE TRIGGER expenses_no_delete BEFORE DELETE ON expenses BEGIN SELECT RAISE(ABORT,'Expenses are immutable'); END;
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'Audit records are immutable'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'Audit records are immutable'); END;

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
