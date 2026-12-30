-- =============================================================================
-- Project:     SpendWise - Smart Financial Risk Detection System
-- File:        05_indexes.sql
-- Purpose:     Create uniqueness safeguards and performance indexes for
--              frequently queried columns and foreign keys
-- Database:    spendwise_db
-- PostgreSQL:  13+ recommended (compatible with 12+)
--
-- EXECUTION NOTE:
-- Run this script after 02_create_tables.sql (and ideally before loading
-- large datasets, or anytime on a live DB). All statements are non-destructive
-- and safe to re-run (IF NOT EXISTS).
-- Note: Primary key columns and UNIQUE constraints already create implicit
-- B-tree indexes in PostgreSQL, so they are NOT duplicated here.
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. USERS
-- Case-insensitive email uniqueness (prevents duplicate logins like
-- User@Example.com vs user@example.com)
-- =============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower
    ON users (LOWER(email));

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_auth_user_id
    ON users (auth_user_id);

-- =============================================================================
-- 2. CATEGORIES
-- NULL-safe and case-insensitive uniqueness for global defaults and user custom
-- categories (works across PostgreSQL 12-17+, without requiring PG 15 NULLS NOT DISTINCT)
-- =============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_default_name_type_lower
    ON categories (LOWER(category_name), category_type)
    WHERE user_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_user_name_type_lower
    ON categories (user_id, LOWER(category_name), category_type)
    WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_categories_user_active
    ON categories (user_id, category_type)
    WHERE is_active = TRUE;

-- =============================================================================
-- 3. TRANSACTIONS
-- Covers dashboard summaries, daily trends, category breakdowns, monthly
-- comparisons, and risk-detection queries
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_transactions_user_date
    ON transactions (user_id, transaction_date DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_user_type_date
    ON transactions (user_id, transaction_type, transaction_date DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_user_category_date
    ON transactions (user_id, category_id, transaction_date DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_transactions_user_client_reference
    ON transactions (user_id, client_reference)
    WHERE client_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_recurring_id
    ON transactions (recurring_id)
    WHERE recurring_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_flagged
    ON transactions (user_id, transaction_date DESC)
    WHERE is_impulse_flagged = TRUE OR is_unusual_flagged = TRUE;

-- =============================================================================
-- 4. BUDGETS
-- NULL-safe uniqueness for overall monthly budgets (category_id IS NULL)
-- and fast period lookups
-- =============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS uq_budgets_user_overall_period
    ON budgets (user_id, budget_month, budget_year)
    WHERE category_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_budgets_user_period
    ON budgets (user_id, budget_year DESC, budget_month DESC);

CREATE INDEX IF NOT EXISTS idx_budgets_category_id
    ON budgets (category_id)
    WHERE category_id IS NOT NULL;

-- =============================================================================
-- 5. RECURRING_PAYMENTS
-- Fast retrieval of active subscriptions and upcoming due dates
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_recurring_user_status_due
    ON recurring_payments (user_id, status, next_due_date);

CREATE INDEX IF NOT EXISTS idx_recurring_active_due
    ON recurring_payments (next_due_date)
    WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_recurring_category_id
    ON recurring_payments (category_id);

-- =============================================================================
-- 6. RISK_ALERTS
-- Optimizes unread/unresolved alert badges, dashboard feeds, and FK cascades
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_risk_alerts_user_detected
    ON risk_alerts (user_id, detected_at DESC);

CREATE INDEX IF NOT EXISTS idx_risk_alerts_user_unread
    ON risk_alerts (user_id, detected_at DESC)
    WHERE is_read = FALSE;

CREATE INDEX IF NOT EXISTS idx_risk_alerts_user_unresolved
    ON risk_alerts (user_id, severity, detected_at DESC)
    WHERE is_resolved = FALSE;

CREATE INDEX IF NOT EXISTS idx_risk_alerts_category_id
    ON risk_alerts (category_id)
    WHERE category_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_risk_alerts_transaction_id
    ON risk_alerts (transaction_id)
    WHERE transaction_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_risk_alerts_budget_id
    ON risk_alerts (budget_id)
    WHERE budget_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_risk_alerts_recurring_id
    ON risk_alerts (recurring_id)
    WHERE recurring_id IS NOT NULL;

-- =============================================================================
-- 7. FINANCIAL_HEALTH
-- Optimizes latest score lookup and monthly trend charts
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_financial_health_user_period
    ON financial_health (user_id, score_year DESC, score_month DESC);

-- =============================================================================
-- 8. SAVINGS_GOALS
-- Optimizes active goals list and upcoming goal deadlines
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_savings_goals_user_status
    ON savings_goals (user_id, status);

CREATE INDEX IF NOT EXISTS idx_savings_goals_category_id
    ON savings_goals (category_id)
    WHERE category_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_savings_goals_active_target_date
    ON savings_goals (user_id, target_date)
    WHERE status = 'active' AND target_date IS NOT NULL;

COMMIT;
