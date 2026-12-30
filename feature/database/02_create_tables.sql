-- =============================================================================
-- Project:     SpendWise - Smart Financial Risk Detection System
-- File:        02_create_tables.sql
-- Purpose:     Create all 8 core tables, constraints, and updated_at triggers
-- Database:    spendwise_db
-- PostgreSQL:  13+ recommended (compatible with 12+)
--
-- EXECUTION NOTE:
-- Make sure you are connected to `spendwise_db` before executing this script.
-- This script is non-destructive and safe to re-run (no DROP statements).
--
-- SUPABASE / NODE.JS (`pg` package) COMPATIBILITY NOTES:
-- 1. All primary keys use INTEGER GENERATED ALWAYS AS IDENTITY, which returns
--    standard JavaScript numbers in `pg` without BIGINT string precision issues.
-- 2. NUMERIC(12,2) columns are returned as strings by `pg` by default to avoid
--    floating-point rounding bugs. Parse explicitly in Node.js (e.g. Number()
--    for display, or a decimal library such as decimal.js for calculations).
-- 3. All timestamps use TIMESTAMPTZ (stored in UTC) and serialize cleanly to
--    ISO-8601 strings for REST APIs and frontend charts.
-- 4. Supabase Auth stores credentials; users.auth_user_id links each profile.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- Shared trigger function to automatically maintain updated_at timestamps
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 1. USERS
-- Stores registered SpendWise accounts and basic income configuration used
-- for balance exhaustion predictions and financial health scoring.
-- =============================================================================
CREATE TABLE IF NOT EXISTS users (
    user_id                  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    auth_user_id             UUID,
    full_name                VARCHAR(100)  NOT NULL,
    email                    VARCHAR(255)  NOT NULL,
    password_hash            VARCHAR(255),
    role                     VARCHAR(20)   NOT NULL DEFAULT 'student',
    currency_code            CHAR(3)       NOT NULL DEFAULT 'INR',
    monthly_income_expected  NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    income_day               SMALLINT,
    is_active                BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at               TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at               TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT chk_users_full_name_not_empty CHECK (TRIM(full_name) <> ''),
    CONSTRAINT chk_users_email_format CHECK (POSITION('@' IN TRIM(email)) > 1),
    CONSTRAINT chk_users_password_hash_not_empty CHECK (password_hash IS NULL OR TRIM(password_hash) <> ''),
    CONSTRAINT chk_users_role CHECK (role IN ('student', 'employee', 'freelancer', 'other')),
    CONSTRAINT chk_users_currency_code CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT chk_users_monthly_income_non_negative CHECK (monthly_income_expected >= 0),
    CONSTRAINT chk_users_income_day CHECK (income_day IS NULL OR income_day BETWEEN 1 AND 31)
);

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS auth_user_id UUID;

ALTER TABLE users
    ALTER COLUMN password_hash DROP NOT NULL;

ALTER TABLE users
    DROP CONSTRAINT IF EXISTS chk_users_password_hash_not_empty;

ALTER TABLE users
    ADD CONSTRAINT chk_users_password_hash_not_empty
    CHECK (password_hash IS NULL OR TRIM(password_hash) <> '');

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_users_auth_user'
          AND conrelid = 'users'::regclass
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT fk_users_auth_user
            FOREIGN KEY (auth_user_id)
            REFERENCES auth.users(id)
            ON DELETE CASCADE;
    END IF;
END $$;

COMMENT ON TABLE users IS 'Registered SpendWise user accounts and expected income preferences.';
COMMENT ON COLUMN users.auth_user_id IS 'Supabase Auth identity linked to this SpendWise profile.';
COMMENT ON COLUMN users.password_hash IS 'Legacy local-auth field; Supabase Auth manages passwords.';
COMMENT ON COLUMN users.income_day IS 'Expected day of month (1-31) when next primary income arrives; used for balance exhaustion prediction.';

-- =============================================================================
-- 2. CATEGORIES
-- Holds global default categories (user_id IS NULL, is_default = TRUE) and
-- user-created custom categories (user_id IS NOT NULL, is_default = FALSE).
-- Avoids duplicating standard categories like Food, Travel, Shopping per user.
-- =============================================================================
CREATE TABLE IF NOT EXISTS categories (
    category_id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        INTEGER,
    category_name  VARCHAR(60)  NOT NULL,
    category_type  VARCHAR(10)  NOT NULL,
    description    VARCHAR(255),
    is_default     BOOLEAN      NOT NULL DEFAULT FALSE,
    is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_categories_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,
    -- Allows transactions to enforce matching (category_id, transaction_type)
    CONSTRAINT uq_categories_id_type UNIQUE (category_id, category_type),
    -- Prevents duplicate category names for the same user (case-insensitive &
    -- NULL-safe uniqueness is additionally enforced in 05_indexes.sql)
    CONSTRAINT uq_categories_user_name_type UNIQUE (user_id, category_name, category_type),
    CONSTRAINT chk_categories_name_not_empty CHECK (TRIM(category_name) <> ''),
    CONSTRAINT chk_categories_type CHECK (category_type IN ('income', 'expense')),
    CONSTRAINT chk_categories_default_owner CHECK (
        (is_default = TRUE  AND user_id IS NULL) OR
        (is_default = FALSE AND user_id IS NOT NULL)
    )
);

COMMENT ON TABLE categories IS 'System default and user-defined income/expense categories.';
COMMENT ON COLUMN categories.user_id IS 'NULL for global default categories; references users(user_id) for custom categories.';

-- =============================================================================
-- 3. TRANSACTIONS
-- Records all income and expense entries. Composite FK to categories guarantees
-- an expense transaction can never reference an income category (and vice versa).
-- Note: fk_transactions_recurring is added after recurring_payments is created.
-- =============================================================================
CREATE TABLE IF NOT EXISTS transactions (
    transaction_id     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id            INTEGER       NOT NULL,
    client_reference   VARCHAR(100),
    category_id        INTEGER       NOT NULL,
    transaction_type   VARCHAR(10)   NOT NULL,
    amount             NUMERIC(12,2) NOT NULL,
    transaction_date   DATE          NOT NULL DEFAULT CURRENT_DATE,
    description        VARCHAR(255),
    payment_method     VARCHAR(20)   NOT NULL DEFAULT 'upi',
    merchant_name      VARCHAR(120),
    is_recurring       BOOLEAN       NOT NULL DEFAULT FALSE,
    recurring_id       INTEGER,
    notes              TEXT,
    is_impulse_flagged BOOLEAN       NOT NULL DEFAULT FALSE,
    is_unusual_flagged BOOLEAN       NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_transactions_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_transactions_category_type
        FOREIGN KEY (category_id, transaction_type)
        REFERENCES categories(category_id, category_type)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,
    CONSTRAINT chk_transactions_type CHECK (transaction_type IN ('income', 'expense')),
    CONSTRAINT chk_transactions_amount_positive CHECK (amount > 0),
    CONSTRAINT chk_transactions_payment_method CHECK (
        payment_method IN ('cash', 'upi', 'debit_card', 'credit_card', 'bank_transfer', 'wallet', 'other')
    )
);

ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS client_reference VARCHAR(100);

COMMENT ON TABLE transactions IS 'Individual income and expense transactions for every user.';
COMMENT ON COLUMN transactions.is_impulse_flagged IS 'Set TRUE by risk engine when purchase consumes a large share of budget/balance.';
COMMENT ON COLUMN transactions.is_unusual_flagged IS 'Set TRUE by risk engine when expense spikes above historical category baseline.';

-- =============================================================================
-- 4. BUDGETS
-- Monthly overall spending budget (category_id IS NULL) and category-specific
-- spending budgets (category_id IS NOT NULL).
-- =============================================================================
CREATE TABLE IF NOT EXISTS budgets (
    budget_id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id              INTEGER       NOT NULL,
    category_id          INTEGER,
    budget_month         SMALLINT      NOT NULL,
    budget_year          SMALLINT      NOT NULL,
    allocated_amount     NUMERIC(12,2) NOT NULL,
    alert_threshold_pct  NUMERIC(5,2)  NOT NULL DEFAULT 80.00,
    notes                VARCHAR(255),
    created_at           TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_budgets_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_budgets_category
        FOREIGN KEY (category_id)
        REFERENCES categories(category_id)
        ON DELETE RESTRICT,
    -- Uniqueness for overall budgets (WHERE category_id IS NULL) is additionally
    -- enforced by a partial unique index in 05_indexes.sql for all PG versions.
    CONSTRAINT uq_budgets_user_cat_period UNIQUE (user_id, category_id, budget_month, budget_year),
    CONSTRAINT chk_budgets_month CHECK (budget_month BETWEEN 1 AND 12),
    CONSTRAINT chk_budgets_year CHECK (budget_year BETWEEN 2000 AND 2100),
    CONSTRAINT chk_budgets_amount_non_negative CHECK (allocated_amount >= 0),
    CONSTRAINT chk_budgets_alert_threshold CHECK (alert_threshold_pct > 0 AND alert_threshold_pct <= 100.00)
);

ALTER TABLE budgets
    DROP CONSTRAINT IF EXISTS chk_budgets_amount_positive;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_budgets_amount_non_negative'
          AND conrelid = 'budgets'::regclass
    ) THEN
        ALTER TABLE budgets
            ADD CONSTRAINT chk_budgets_amount_non_negative CHECK (allocated_amount >= 0);
    END IF;
END $$;

COMMENT ON TABLE budgets IS 'Monthly overall and per-category spending budgets with customizable warning thresholds.';
COMMENT ON COLUMN budgets.category_id IS 'NULL represents the overall monthly budget; non-NULL represents a specific expense category budget.';

-- =============================================================================
-- 5. RECURRING_PAYMENTS
-- Tracks subscriptions, rent, bills, and other periodic commitments to support
-- Subscription Leak Detection and Balance Exhaustion Prediction.
-- =============================================================================
CREATE TABLE IF NOT EXISTS recurring_payments (
    recurring_id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id           INTEGER       NOT NULL,
    category_id       INTEGER       NOT NULL,
    title             VARCHAR(120)  NOT NULL,
    amount            NUMERIC(12,2) NOT NULL,
    frequency         VARCHAR(20)   NOT NULL,
    start_date        DATE          NOT NULL,
    next_due_date     DATE          NOT NULL,
    end_date          DATE,
    payment_method    VARCHAR(20)   NOT NULL DEFAULT 'upi',
    auto_pay          BOOLEAN       NOT NULL DEFAULT TRUE,
    last_paid_date    DATE,
    last_reviewed_at  TIMESTAMPTZ,
    status            VARCHAR(20)   NOT NULL DEFAULT 'active',
    is_essential      BOOLEAN       NOT NULL DEFAULT FALSE,
    notes             VARCHAR(255),
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_recurring_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_recurring_category
        FOREIGN KEY (category_id)
        REFERENCES categories(category_id)
        ON DELETE RESTRICT,
    CONSTRAINT chk_recurring_title_not_empty CHECK (TRIM(title) <> ''),
    CONSTRAINT chk_recurring_amount_positive CHECK (amount > 0),
    CONSTRAINT chk_recurring_frequency CHECK (
        frequency IN ('daily', 'weekly', 'biweekly', 'monthly', 'quarterly', 'yearly')
    ),
    CONSTRAINT chk_recurring_payment_method CHECK (
        payment_method IN ('cash', 'upi', 'debit_card', 'credit_card', 'bank_transfer', 'wallet', 'other')
    ),
    CONSTRAINT chk_recurring_status CHECK (status IN ('active', 'paused', 'cancelled')),
    CONSTRAINT chk_recurring_due_after_start CHECK (next_due_date >= start_date),
    CONSTRAINT chk_recurring_end_after_start CHECK (end_date IS NULL OR end_date >= start_date)
);

COMMENT ON TABLE recurring_payments IS 'Scheduled bills and subscriptions used for Subscription Leak Detection and cash-flow forecasting.';
COMMENT ON COLUMN recurring_payments.last_reviewed_at IS 'Timestamp when the user last acknowledged/reviewed this subscription.';

-- Add deferred FK from transactions.recurring_id -> recurring_payments.recurring_id
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_transactions_recurring'
    ) THEN
        ALTER TABLE transactions
            ADD CONSTRAINT fk_transactions_recurring
            FOREIGN KEY (recurring_id)
            REFERENCES recurring_payments(recurring_id)
            ON DELETE SET NULL;
    END IF;
END $$;

-- =============================================================================
-- 6. RISK_ALERTS
-- Stores warnings and actionable suggestions generated by SpendWise's
-- Smart Financial Risk Detection rules.
-- =============================================================================
CREATE TABLE IF NOT EXISTS risk_alerts (
    alert_id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id             INTEGER       NOT NULL,
    category_id         INTEGER,
    transaction_id      INTEGER,
    budget_id           INTEGER,
    recurring_id        INTEGER,
    alert_type          VARCHAR(30)   NOT NULL,
    severity            VARCHAR(10)   NOT NULL,
    title               VARCHAR(150)  NOT NULL,
    message             TEXT          NOT NULL,
    suggestion          TEXT          NOT NULL,
    metric_value        NUMERIC(12,2),
    threshold_value     NUMERIC(12,2),
    alert_period_month  SMALLINT,
    alert_period_year   SMALLINT,
    is_read             BOOLEAN       NOT NULL DEFAULT FALSE,
    is_resolved         BOOLEAN       NOT NULL DEFAULT FALSE,
    resolved_at         TIMESTAMPTZ,
    detected_at         TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_risk_alerts_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_risk_alerts_category
        FOREIGN KEY (category_id)
        REFERENCES categories(category_id)
        ON DELETE SET NULL,
    CONSTRAINT fk_risk_alerts_transaction
        FOREIGN KEY (transaction_id)
        REFERENCES transactions(transaction_id)
        ON DELETE SET NULL,
    CONSTRAINT fk_risk_alerts_budget
        FOREIGN KEY (budget_id)
        REFERENCES budgets(budget_id)
        ON DELETE SET NULL,
    CONSTRAINT fk_risk_alerts_recurring
        FOREIGN KEY (recurring_id)
        REFERENCES recurring_payments(recurring_id)
        ON DELETE SET NULL,
    CONSTRAINT chk_risk_alerts_type CHECK (
        alert_type IN (
            'overspending',
            'budget_threshold',
            'unusual_expense',
            'spending_pattern',
            'balance_exhaustion',
            'impulse_purchase',
            'subscription_leak'
        )
    ),
    CONSTRAINT chk_risk_alerts_severity CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    CONSTRAINT chk_risk_alerts_title_not_empty CHECK (TRIM(title) <> ''),
    CONSTRAINT chk_risk_alerts_message_not_empty CHECK (TRIM(message) <> ''),
    CONSTRAINT chk_risk_alerts_suggestion_not_empty CHECK (TRIM(suggestion) <> ''),
    CONSTRAINT chk_risk_alerts_month CHECK (alert_period_month IS NULL OR alert_period_month BETWEEN 1 AND 12),
    CONSTRAINT chk_risk_alerts_year CHECK (alert_period_year IS NULL OR alert_period_year BETWEEN 2000 AND 2100),
    CONSTRAINT chk_risk_alerts_resolved_at CHECK (
        (is_resolved = FALSE AND resolved_at IS NULL) OR
        (is_resolved = TRUE  AND resolved_at IS NOT NULL)
    )
);

COMMENT ON TABLE risk_alerts IS 'Smart financial risk warnings and recommendations generated for users.';

-- =============================================================================
-- 7. FINANCIAL_HEALTH
-- Stores monthly Financial Health Score (0-100) snapshots along with all five
-- contributing factors described in the SpendWise problem statement.
-- =============================================================================
CREATE TABLE IF NOT EXISTS financial_health (
    health_id                   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id                     INTEGER       NOT NULL,
    score_month                 SMALLINT      NOT NULL,
    score_year                  SMALLINT      NOT NULL,
    overall_score               NUMERIC(5,2)  NOT NULL,
    risk_level                  VARCHAR(15)   NOT NULL,
    budget_utilisation_pct      NUMERIC(6,2)  NOT NULL DEFAULT 0.00,
    savings_pct                 NUMERIC(6,2)  NOT NULL DEFAULT 0.00,
    spending_consistency_score  NUMERIC(5,2)  NOT NULL DEFAULT 0.00,
    unusual_expense_count       INTEGER       NOT NULL DEFAULT 0,
    total_income                NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_expenses              NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    remaining_balance           NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    summary_note                TEXT,
    calculated_at               TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                  TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_financial_health_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,
    CONSTRAINT uq_financial_health_user_period UNIQUE (user_id, score_month, score_year),
    CONSTRAINT chk_financial_health_month CHECK (score_month BETWEEN 1 AND 12),
    CONSTRAINT chk_financial_health_year CHECK (score_year BETWEEN 2000 AND 2100),
    CONSTRAINT chk_financial_health_score CHECK (overall_score BETWEEN 0.00 AND 100.00),
    CONSTRAINT chk_financial_health_risk_level CHECK (
        risk_level IN ('excellent', 'good', 'moderate', 'high_risk', 'critical')
    ),
    CONSTRAINT chk_financial_health_budget_util CHECK (budget_utilisation_pct >= 0.00),
    CONSTRAINT chk_financial_health_savings_pct CHECK (savings_pct BETWEEN -1000.00 AND 100.00),
    CONSTRAINT chk_financial_health_consistency CHECK (spending_consistency_score BETWEEN 0.00 AND 100.00),
    CONSTRAINT chk_financial_health_unusual_count CHECK (unusual_expense_count >= 0),
    CONSTRAINT chk_financial_health_income_non_negative CHECK (total_income >= 0.00),
    CONSTRAINT chk_financial_health_expenses_non_negative CHECK (total_expenses >= 0.00)
);

COMMENT ON TABLE financial_health IS 'Monthly Financial Health Score (0-100) and breakdown metrics per user.';

-- =============================================================================
-- 8. SAVINGS_GOALS
-- Stores user savings targets, progress, priority, and status.
-- =============================================================================
CREATE TABLE IF NOT EXISTS savings_goals (
    goal_id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id         INTEGER       NOT NULL,
    category_id     INTEGER,
    goal_name       VARCHAR(120)  NOT NULL,
    description     VARCHAR(255),
    target_amount   NUMERIC(12,2) NOT NULL,
    current_amount  NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    start_date      DATE          NOT NULL DEFAULT CURRENT_DATE,
    target_date     DATE,
    priority        VARCHAR(10)   NOT NULL DEFAULT 'medium',
    status          VARCHAR(15)   NOT NULL DEFAULT 'active',
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_savings_goals_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_savings_goals_category
        FOREIGN KEY (category_id)
        REFERENCES categories(category_id)
        ON DELETE SET NULL,
    CONSTRAINT chk_savings_goals_name_not_empty CHECK (TRIM(goal_name) <> ''),
    CONSTRAINT chk_savings_goals_target_positive CHECK (target_amount > 0),
    CONSTRAINT chk_savings_goals_current_non_negative CHECK (current_amount >= 0),
    CONSTRAINT chk_savings_goals_target_after_start CHECK (target_date IS NULL OR target_date >= start_date),
    CONSTRAINT chk_savings_goals_priority CHECK (priority IN ('low', 'medium', 'high')),
    CONSTRAINT chk_savings_goals_status CHECK (status IN ('active', 'completed', 'paused', 'cancelled'))
);

COMMENT ON TABLE savings_goals IS 'User savings targets, progress tracking, and target dates.';

-- =============================================================================
-- UPDATED_AT TRIGGERS (idempotent creation without DROP statements)
-- =============================================================================
DO $$
DECLARE
    tbl TEXT;
    trg TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'users',
        'categories',
        'transactions',
        'budgets',
        'recurring_payments',
        'financial_health',
        'savings_goals'
    ]
    LOOP
        trg := 'trg_' || tbl || '_set_updated_at';
        IF NOT EXISTS (
            SELECT 1
            FROM pg_trigger
            WHERE tgname = trg
        ) THEN
            EXECUTE format(
                'CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
                trg,
                tbl
            );
        END IF;
    END LOOP;
END $$;

COMMIT;
