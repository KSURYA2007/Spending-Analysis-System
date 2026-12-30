-- =============================================================================
-- Project:     SpendWise - Smart Financial Risk Detection System
-- File:        04_queries.sql
-- Purpose:     Parameterized PostgreSQL query library ready for Node.js (`pg`)
-- Database:    spendwise_db
--
-- USAGE NOTE FOR NODE.JS BACKEND TEAM:
-- All queries below use positional placeholders ($1, $2, ...) compatible with
-- `pool.query(sql, params)` from the `pg` package. This prevents SQL injection.
-- Never concatenate raw user input into SQL strings.
--
-- TO TEST IN VS CODE / psql:
-- Replace $1, $2, ... with literal values, or wrap in PREPARE / EXECUTE:
--   PREPARE test_q(INT, INT, INT) AS <query>;
--   EXECUTE test_q(1, 12, 2026);
-- =============================================================================

-- =============================================================================
-- 1. USER REGISTRATION & RETRIEVAL
-- =============================================================================

-- 1a. Register a new user (always hash password in Node.js before calling)
-- Params: $1 full_name, $2 email, $3 password_hash, $4 role,
--         $5 currency_code, $6 monthly_income_expected, $7 income_day
INSERT INTO users (
    full_name,
    email,
    password_hash,
    role,
    currency_code,
    monthly_income_expected,
    income_day
)
VALUES (
    TRIM($1),
    LOWER(TRIM($2)),
    $3,
    COALESCE($4, 'student'),
    COALESCE($5, 'INR'),
    COALESCE($6, 0.00),
    $7
)
RETURNING
    user_id,
    full_name,
    email,
    role,
    currency_code,
    monthly_income_expected,
    income_day,
    is_active,
    created_at;

-- 1b. Retrieve user by email (for login verification in Node.js)
-- Params: $1 email
SELECT
    user_id,
    full_name,
    email,
    password_hash,
    role,
    currency_code,
    monthly_income_expected,
    income_day,
    is_active
FROM users
WHERE LOWER(email) = LOWER(TRIM($1))
  AND is_active = TRUE;

-- 1c. Retrieve user profile by ID (never expose password_hash in API responses)
-- Params: $1 user_id
SELECT
    user_id,
    full_name,
    email,
    role,
    currency_code,
    monthly_income_expected,
    income_day,
    created_at,
    updated_at
FROM users
WHERE user_id = $1
  AND is_active = TRUE;

-- 1d. List all active users (admin / demo overview)
SELECT
    user_id,
    full_name,
    email,
    role,
    currency_code,
    monthly_income_expected,
    income_day,
    created_at
FROM users
WHERE is_active = TRUE
ORDER BY created_at DESC;

-- 1e. List available categories for a user (global defaults + user custom)
-- Params: $1 user_id, $2 optional category_type ('income' | 'expense' | NULL)
SELECT
    category_id,
    category_name,
    category_type,
    description,
    is_default
FROM categories
WHERE is_active = TRUE
  AND (user_id IS NULL OR user_id = $1)
  AND ($2::VARCHAR IS NULL OR category_type = $2)
ORDER BY is_default DESC, category_type, category_name;


-- =============================================================================
-- 2. TRANSACTION MANAGEMENT (ADD, RETRIEVE, UPDATE, DELETE)
-- =============================================================================

-- 2a. Add a new income or expense transaction
-- Params: $1 user_id, $2 category_id, $3 transaction_type, $4 amount,
--         $5 transaction_date, $6 description, $7 payment_method,
--         $8 merchant_name, $9 is_recurring, $10 recurring_id, $11 notes
INSERT INTO transactions (
    user_id,
    category_id,
    transaction_type,
    amount,
    transaction_date,
    description,
    payment_method,
    merchant_name,
    is_recurring,
    recurring_id,
    notes
)
VALUES (
    $1, $2, $3, $4,
    COALESCE($5::DATE, CURRENT_DATE),
    $6,
    COALESCE($7, 'upi'),
    $8,
    COALESCE($9, FALSE),
    $10,
    $11
)
RETURNING *;

-- 2b. Retrieve filtered & paginated transactions for a user
-- Params: $1 user_id, $2 start_date (or NULL), $3 end_date (or NULL),
--         $4 transaction_type (or NULL), $5 category_id (or NULL),
--         $6 limit, $7 offset
SELECT
    t.transaction_id,
    t.transaction_type,
    t.amount,
    t.transaction_date,
    t.description,
    t.payment_method,
    t.merchant_name,
    t.is_recurring,
    t.is_impulse_flagged,
    t.is_unusual_flagged,
    c.category_id,
    c.category_name
FROM transactions t
JOIN categories c ON c.category_id = t.category_id
WHERE t.user_id = $1
  AND ($2::DATE IS NULL OR t.transaction_date >= $2)
  AND ($3::DATE IS NULL OR t.transaction_date <= $3)
  AND ($4::VARCHAR IS NULL OR t.transaction_type = $4)
  AND ($5::INT IS NULL OR t.category_id = $5)
ORDER BY t.transaction_date DESC, t.transaction_id DESC
LIMIT $6 OFFSET $7;

-- 2c. Update a transaction (scoped by user_id to prevent cross-user edits)
-- Params: $1 transaction_id, $2 user_id, $3 category_id, $4 transaction_type,
--         $5 amount, $6 transaction_date, $7 description, $8 payment_method,
--         $9 merchant_name, $10 notes
UPDATE transactions
SET
    category_id      = $3,
    transaction_type = $4,
    amount           = $5,
    transaction_date = $6,
    description      = $7,
    payment_method   = $8,
    merchant_name    = $9,
    notes            = $10
WHERE transaction_id = $1
  AND user_id = $2
RETURNING *;

-- 2d. Delete a transaction (TEMPLATE ONLY - scoped by user_id)
-- Params: $1 transaction_id, $2 user_id
DELETE FROM transactions
WHERE transaction_id = $1
  AND user_id = $2
RETURNING transaction_id, transaction_type, amount, transaction_date;


-- =============================================================================
-- 3. TOTAL INCOME, TOTAL EXPENSES & AVAILABLE BALANCE
-- =============================================================================

-- 3a. Total income for a user (all-time or specific month/year)
-- Params: $1 user_id, $2 month (1-12 or NULL), $3 year (or NULL)
SELECT
    COALESCE(SUM(amount), 0.00) AS total_income
FROM transactions
WHERE user_id = $1
  AND transaction_type = 'income'
  AND ($2::INT IS NULL OR EXTRACT(MONTH FROM transaction_date) = $2)
  AND ($3::INT IS NULL OR EXTRACT(YEAR  FROM transaction_date) = $3);

-- 3b. Total expenses for a user (all-time or specific month/year)
-- Params: $1 user_id, $2 month (1-12 or NULL), $3 year (or NULL)
SELECT
    COALESCE(SUM(amount), 0.00) AS total_expenses
FROM transactions
WHERE user_id = $1
  AND transaction_type = 'expense'
  AND ($2::INT IS NULL OR EXTRACT(MONTH FROM transaction_date) = $2)
  AND ($3::INT IS NULL OR EXTRACT(YEAR  FROM transaction_date) = $3);

-- 3c. Available balance & monthly cash-flow summary in a single query
-- Params: $1 user_id, $2 month (1-12 or NULL), $3 year (or NULL)
SELECT
    COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'income'),  0.00) AS total_income,
    COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'expense'), 0.00) AS total_expenses,
    COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'income'),  0.00)
      - COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'expense'), 0.00) AS available_balance,
    ROUND(
        CASE
            WHEN COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'income'), 0) > 0 THEN
                (
                    (COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'income'), 0)
                     - COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'expense'), 0))
                    / SUM(amount) FILTER (WHERE transaction_type = 'income')
                ) * 100
            ELSE 0.00
        END,
        2
    ) AS savings_percentage
FROM transactions
WHERE user_id = $1
  AND ($2::INT IS NULL OR EXTRACT(MONTH FROM transaction_date) = $2)
  AND ($3::INT IS NULL OR EXTRACT(YEAR  FROM transaction_date) = $3);


-- =============================================================================
-- 4. CATEGORY-WISE EXPENSE ANALYSIS
-- =============================================================================

-- Category totals, transaction count, and % share for a given month/year
-- Params: $1 user_id, $2 month (1-12), $3 year
WITH category_totals AS (
    SELECT
        c.category_id,
        c.category_name,
        COUNT(t.transaction_id) AS transaction_count,
        SUM(t.amount)           AS total_spent,
        ROUND(AVG(t.amount), 2) AS avg_transaction_amount
    FROM transactions t
    JOIN categories c ON c.category_id = t.category_id
    WHERE t.user_id = $1
      AND t.transaction_type = 'expense'
      AND EXTRACT(MONTH FROM t.transaction_date) = $2
      AND EXTRACT(YEAR  FROM t.transaction_date) = $3
    GROUP BY c.category_id, c.category_name
)
SELECT
    category_id,
    category_name,
    transaction_count,
    total_spent,
    avg_transaction_amount,
    ROUND(
        (total_spent / NULLIF(SUM(total_spent) OVER (), 0)) * 100,
        2
    ) AS expense_share_pct
FROM category_totals
ORDER BY total_spent DESC;


-- =============================================================================
-- 5. MONTHLY EXPENSE ANALYSIS (WITH MONTH-OVER-MONTH COMPARISON)
-- =============================================================================

-- Monthly income, expense, net savings, and MoM expense change %
-- Params: $1 user_id, $2 number of months back (e.g. 6 or 12)
WITH monthly_summary AS (
    SELECT
        DATE_TRUNC('month', transaction_date)::DATE AS month_start,
        EXTRACT(YEAR  FROM transaction_date)::INT   AS year,
        EXTRACT(MONTH FROM transaction_date)::INT   AS month,
        COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'income'),  0.00) AS total_income,
        COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'expense'), 0.00) AS total_expenses
    FROM transactions
    WHERE user_id = $1
      AND transaction_date >= (DATE_TRUNC('month', CURRENT_DATE) - (($2 - 1) || ' months')::INTERVAL)
    GROUP BY 1, 2, 3
)
SELECT
    year,
    month,
    total_income,
    total_expenses,
    (total_income - total_expenses) AS net_savings,
    LAG(total_expenses) OVER (ORDER BY month_start) AS prev_month_expenses,
    ROUND(
        (
            (total_expenses - LAG(total_expenses) OVER (ORDER BY month_start))
            / NULLIF(LAG(total_expenses) OVER (ORDER BY month_start), 0)
        ) * 100,
        2
    ) AS mom_expense_change_pct
FROM monthly_summary
ORDER BY month_start ASC;

-- Daily spending trend for dashboard line/bar chart
-- Params: $1 user_id, $2 month (1-12), $3 year
SELECT
    transaction_date,
    SUM(amount) AS daily_expense
FROM transactions
WHERE user_id = $1
  AND transaction_type = 'expense'
  AND EXTRACT(MONTH FROM transaction_date) = $2
  AND EXTRACT(YEAR  FROM transaction_date) = $3
GROUP BY transaction_date
ORDER BY transaction_date ASC;


-- =============================================================================
-- 6. BUDGET UTILISATION PERCENTAGE
-- =============================================================================

-- Overall AND category-wise budget utilisation for a given month/year
-- Params: $1 user_id, $2 month (1-12), $3 year
SELECT
    b.budget_id,
    COALESCE(c.category_name, 'Overall Monthly Budget') AS budget_scope,
    b.category_id,
    b.allocated_amount,
    COALESCE(SUM(t.amount), 0.00) AS spent_amount,
    (b.allocated_amount - COALESCE(SUM(t.amount), 0.00)) AS remaining_budget,
    ROUND(
        (COALESCE(SUM(t.amount), 0.00) / NULLIF(b.allocated_amount, 0)) * 100,
        2
    ) AS utilisation_pct,
    b.alert_threshold_pct,
    CASE
        WHEN COALESCE(SUM(t.amount), 0.00) > b.allocated_amount THEN 'exceeded'
        WHEN (COALESCE(SUM(t.amount), 0.00) / NULLIF(b.allocated_amount, 0)) * 100 >= b.alert_threshold_pct THEN 'warning'
        ELSE 'on_track'
    END AS budget_status
FROM budgets b
LEFT JOIN categories c
    ON c.category_id = b.category_id
LEFT JOIN transactions t
    ON t.user_id = b.user_id
   AND t.transaction_type = 'expense'
   AND EXTRACT(MONTH FROM t.transaction_date) = b.budget_month
   AND EXTRACT(YEAR  FROM t.transaction_date) = b.budget_year
   AND (b.category_id IS NULL OR t.category_id = b.category_id)
WHERE b.user_id = $1
  AND b.budget_month = $2
  AND b.budget_year  = $3
GROUP BY
    b.budget_id,
    b.category_id,
    c.category_name,
    b.allocated_amount,
    b.alert_threshold_pct
ORDER BY (b.category_id IS NOT NULL), utilisation_pct DESC;


-- =============================================================================
-- 7. DETECTING OVERSPENDING & SMART RISK PATTERNS
-- =============================================================================

-- 7a. Detect budgets that have reached warning threshold or exceeded 100%
-- Params: $1 user_id, $2 month (1-12), $3 year
WITH budget_eval AS (
    SELECT
        b.budget_id,
        b.category_id,
        COALESCE(c.category_name, 'Overall Monthly Budget') AS budget_scope,
        b.allocated_amount,
        COALESCE(SUM(t.amount), 0.00) AS spent_amount,
        ROUND(
            (COALESCE(SUM(t.amount), 0.00) / NULLIF(b.allocated_amount, 0)) * 100,
            2
        ) AS utilisation_pct,
        b.alert_threshold_pct
    FROM budgets b
    LEFT JOIN categories c
        ON c.category_id = b.category_id
    LEFT JOIN transactions t
        ON t.user_id = b.user_id
       AND t.transaction_type = 'expense'
       AND EXTRACT(MONTH FROM t.transaction_date) = b.budget_month
       AND EXTRACT(YEAR  FROM t.transaction_date) = b.budget_year
       AND (b.category_id IS NULL OR t.category_id = b.category_id)
    WHERE b.user_id = $1
      AND b.budget_month = $2
      AND b.budget_year  = $3
    GROUP BY b.budget_id, b.category_id, c.category_name, b.allocated_amount, b.alert_threshold_pct
)
SELECT
    budget_id,
    budget_scope,
    allocated_amount,
    spent_amount,
    (spent_amount - allocated_amount) AS overspent_amount,
    utilisation_pct,
    alert_threshold_pct,
    CASE
        WHEN spent_amount > allocated_amount THEN 'overspending'
        ELSE 'budget_threshold'
    END AS risk_type
FROM budget_eval
WHERE utilisation_pct >= alert_threshold_pct
ORDER BY utilisation_pct DESC;

-- 7b. Detect unusual category spending spikes vs previous month
-- Params: $1 user_id, $2 current_month (1-12), $3 current_year, $4 spike_pct (e.g. 30)
WITH periods AS (
    SELECT
        MAKE_DATE($3, $2, 1) AS curr_start,
        (MAKE_DATE($3, $2, 1) - INTERVAL '1 month')::DATE AS prev_start
),
cat_compare AS (
    SELECT
        c.category_id,
        c.category_name,
        COALESCE(SUM(t.amount) FILTER (
            WHERE DATE_TRUNC('month', t.transaction_date)::DATE = p.curr_start
        ), 0.00) AS current_month_spend,
        COALESCE(SUM(t.amount) FILTER (
            WHERE DATE_TRUNC('month', t.transaction_date)::DATE = p.prev_start
        ), 0.00) AS previous_month_spend
    FROM transactions t
    JOIN categories c ON c.category_id = t.category_id
    CROSS JOIN periods p
    WHERE t.user_id = $1
      AND t.transaction_type = 'expense'
      AND t.transaction_date >= p.prev_start
      AND t.transaction_date <  (p.curr_start + INTERVAL '1 month')::DATE
    GROUP BY c.category_id, c.category_name
)
SELECT
    category_id,
    category_name,
    previous_month_spend,
    current_month_spend,
    ROUND(
        ((current_month_spend - previous_month_spend) / NULLIF(previous_month_spend, 0)) * 100,
        2
    ) AS increase_pct
FROM cat_compare
WHERE previous_month_spend > 0
  AND ((current_month_spend - previous_month_spend) / previous_month_spend) * 100 >= $4
ORDER BY increase_pct DESC;

-- 7c. Balance exhaustion projection for the current month
-- Params: $1 user_id, $2 month (1-12), $3 year, $4 as_of_date (e.g. CURRENT_DATE)
WITH month_stats AS (
    SELECT
        COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'income'),  0.00) AS total_income,
        COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'expense'), 0.00) AS total_expenses,
        GREATEST(EXTRACT(DAY FROM $4::DATE)::INT, 1) AS days_elapsed,
        EXTRACT(DAY FROM (DATE_TRUNC('month', MAKE_DATE($3, $2, 1)) + INTERVAL '1 month - 1 day'))::INT AS days_in_month
    FROM transactions
    WHERE user_id = $1
      AND EXTRACT(MONTH FROM transaction_date) = $2
      AND EXTRACT(YEAR  FROM transaction_date) = $3
      AND transaction_date <= $4::DATE
)
SELECT
    total_income,
    total_expenses,
    (total_income - total_expenses) AS remaining_balance,
    days_elapsed,
    (days_in_month - days_elapsed) AS days_remaining,
    ROUND(total_expenses / days_elapsed, 2) AS avg_daily_spend,
    ROUND(
        (total_income - total_expenses) / NULLIF(total_expenses / days_elapsed, 0),
        1
    ) AS estimated_days_until_exhaustion,
    ROUND(
        (total_expenses / days_elapsed) * days_in_month,
        2
    ) AS projected_month_end_expenses
FROM month_stats;

-- 7d. Potential impulse purchases (single expense >= $2 % of monthly budget or income)
-- Params: $1 user_id, $2 month (1-12), $3 year, $4 threshold_pct (e.g. 15)
WITH base AS (
    SELECT COALESCE(
        (
            SELECT allocated_amount
            FROM budgets
            WHERE user_id = $1
              AND category_id IS NULL
              AND budget_month = $2
              AND budget_year  = $3
        ),
        (
            SELECT monthly_income_expected
            FROM users
            WHERE user_id = $1
        )
    ) AS reference_amount
)
SELECT
    t.transaction_id,
    t.transaction_date,
    c.category_name,
    t.description,
    t.amount,
    b.reference_amount,
    ROUND((t.amount / NULLIF(b.reference_amount, 0)) * 100, 2) AS pct_of_reference
FROM transactions t
JOIN categories c ON c.category_id = t.category_id
CROSS JOIN base b
WHERE t.user_id = $1
  AND t.transaction_type = 'expense'
  AND EXTRACT(MONTH FROM t.transaction_date) = $2
  AND EXTRACT(YEAR  FROM t.transaction_date) = $3
  AND b.reference_amount > 0
  AND (t.amount / b.reference_amount) * 100 >= $4
ORDER BY pct_of_reference DESC;


-- =============================================================================
-- 8. FINANCIAL RISK ALERTS
-- =============================================================================

-- 8a. Retrieve risk alerts for a user (newest & most severe first)
-- Params: $1 user_id, $2 only_unresolved (BOOLEAN), $3 severity (or NULL)
SELECT
    a.alert_id,
    a.alert_type,
    a.severity,
    a.title,
    a.message,
    a.suggestion,
    a.metric_value,
    a.threshold_value,
    a.alert_period_month,
    a.alert_period_year,
    a.is_read,
    a.is_resolved,
    a.resolved_at,
    a.detected_at,
    c.category_name,
    a.transaction_id,
    a.budget_id,
    a.recurring_id
FROM risk_alerts a
LEFT JOIN categories c ON c.category_id = a.category_id
WHERE a.user_id = $1
  AND ($2::BOOLEAN IS FALSE OR a.is_resolved = FALSE)
  AND ($3::VARCHAR IS NULL OR a.severity = $3)
ORDER BY
    a.is_resolved ASC,
    CASE a.severity
        WHEN 'critical' THEN 1
        WHEN 'high'     THEN 2
        WHEN 'medium'   THEN 3
        WHEN 'low'      THEN 4
    END,
    a.detected_at DESC;

-- 8b. Mark an alert as read
-- Params: $1 alert_id, $2 user_id
UPDATE risk_alerts
SET is_read = TRUE
WHERE alert_id = $1
  AND user_id = $2
RETURNING alert_id, is_read;

-- 8c. Resolve an alert
-- Params: $1 alert_id, $2 user_id
UPDATE risk_alerts
SET
    is_read     = TRUE,
    is_resolved = TRUE,
    resolved_at = CURRENT_TIMESTAMP
WHERE alert_id = $1
  AND user_id = $2
RETURNING alert_id, is_resolved, resolved_at;


-- =============================================================================
-- 9. FINANCIAL HEALTH SCORES
-- =============================================================================

-- 9a. Retrieve latest financial health score for a user
-- Params: $1 user_id
SELECT
    health_id,
    score_month,
    score_year,
    overall_score,
    risk_level,
    budget_utilisation_pct,
    savings_pct,
    spending_consistency_score,
    unusual_expense_count,
    total_income,
    total_expenses,
    remaining_balance,
    summary_note,
    calculated_at
FROM financial_health
WHERE user_id = $1
ORDER BY score_year DESC, score_month DESC
LIMIT 1;

-- 9b. Retrieve historical financial health score trend
-- Params: $1 user_id, $2 limit (e.g. 6 or 12)
SELECT
    score_year,
    score_month,
    overall_score,
    risk_level,
    budget_utilisation_pct,
    savings_pct,
    spending_consistency_score,
    unusual_expense_count,
    remaining_balance
FROM financial_health
WHERE user_id = $1
ORDER BY score_year ASC, score_month ASC
LIMIT $2;

-- 9c. Upsert monthly financial health score (called after recalculating in Node.js)
-- Params: $1 user_id, $2 score_month, $3 score_year, $4 overall_score,
--         $5 risk_level, $6 budget_utilisation_pct, $7 savings_pct,
--         $8 spending_consistency_score, $9 unusual_expense_count,
--         $10 total_income, $11 total_expenses, $12 remaining_balance, $13 summary_note
INSERT INTO financial_health (
    user_id, score_month, score_year, overall_score, risk_level,
    budget_utilisation_pct, savings_pct, spending_consistency_score,
    unusual_expense_count, total_income, total_expenses, remaining_balance, summary_note
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
ON CONFLICT (user_id, score_month, score_year) DO UPDATE SET
    overall_score              = EXCLUDED.overall_score,
    risk_level                 = EXCLUDED.risk_level,
    budget_utilisation_pct     = EXCLUDED.budget_utilisation_pct,
    savings_pct                = EXCLUDED.savings_pct,
    spending_consistency_score = EXCLUDED.spending_consistency_score,
    unusual_expense_count      = EXCLUDED.unusual_expense_count,
    total_income               = EXCLUDED.total_income,
    total_expenses             = EXCLUDED.total_expenses,
    remaining_balance          = EXCLUDED.remaining_balance,
    summary_note               = EXCLUDED.summary_note,
    calculated_at              = CURRENT_TIMESTAMP
RETURNING *;


-- =============================================================================
-- 10. RECURRING PAYMENTS & SUBSCRIPTION LEAK DETECTION
-- =============================================================================

-- 10a. Retrieve all active recurring payments for a user
-- Params: $1 user_id
SELECT
    rp.recurring_id,
    rp.title,
    c.category_name,
    rp.amount,
    rp.frequency,
    rp.next_due_date,
    rp.payment_method,
    rp.auto_pay,
    rp.is_essential,
    rp.status,
    rp.last_paid_date,
    rp.last_reviewed_at
FROM recurring_payments rp
JOIN categories c ON c.category_id = rp.category_id
WHERE rp.user_id = $1
  AND rp.status = 'active'
ORDER BY rp.next_due_date ASC;

-- 10b. Upcoming recurring payments due within the next N days
-- Params: $1 user_id, $2 days_ahead (e.g. 7 or 30)
SELECT
    rp.recurring_id,
    rp.title,
    c.category_name,
    rp.amount,
    rp.frequency,
    rp.next_due_date,
    (rp.next_due_date - CURRENT_DATE) AS days_until_due,
    rp.auto_pay,
    rp.is_essential
FROM recurring_payments rp
JOIN categories c ON c.category_id = rp.category_id
WHERE rp.user_id = $1
  AND rp.status = 'active'
  AND rp.next_due_date BETWEEN CURRENT_DATE AND (CURRENT_DATE + $2::INT)
ORDER BY rp.next_due_date ASC;

-- 10c. Detect potential subscription leaks (non-essential & unreviewed > 60 days)
-- Params: $1 user_id, $2 stale_days (e.g. 60)
SELECT
    rp.recurring_id,
    rp.title,
    rp.amount,
    rp.frequency,
    ROUND(
        CASE rp.frequency
            WHEN 'daily'     THEN rp.amount * 365
            WHEN 'weekly'    THEN rp.amount * 52
            WHEN 'biweekly'  THEN rp.amount * 26
            WHEN 'monthly'   THEN rp.amount * 12
            WHEN 'quarterly' THEN rp.amount * 4
            WHEN 'yearly'    THEN rp.amount
        END,
        2
    ) AS estimated_annual_cost,
    rp.last_reviewed_at,
    rp.next_due_date
FROM recurring_payments rp
WHERE rp.user_id = $1
  AND rp.status = 'active'
  AND rp.is_essential = FALSE
  AND (
      rp.last_reviewed_at IS NULL
      OR rp.last_reviewed_at < (CURRENT_TIMESTAMP - ($2 || ' days')::INTERVAL)
  )
ORDER BY estimated_annual_cost DESC;


-- =============================================================================
-- 11. SAVINGS GOALS PROGRESS
-- =============================================================================

-- Retrieve user savings goals with completion percentage and remaining amount
-- Params: $1 user_id, $2 status (or NULL for all)
SELECT
    sg.goal_id,
    sg.goal_name,
    c.category_name,
    sg.target_amount,
    sg.current_amount,
    GREATEST(sg.target_amount - sg.current_amount, 0.00) AS remaining_amount,
    ROUND(
        LEAST((sg.current_amount / NULLIF(sg.target_amount, 0)) * 100, 100.00),
        2
    ) AS progress_pct,
    sg.start_date,
    sg.target_date,
    sg.priority,
    sg.status
FROM savings_goals sg
LEFT JOIN categories c ON c.category_id = sg.category_id
WHERE sg.user_id = $1
  AND ($2::VARCHAR IS NULL OR sg.status = $2)
ORDER BY
    CASE sg.priority
        WHEN 'high'   THEN 1
        WHEN 'medium' THEN 2
        WHEN 'low'    THEN 3
    END,
    sg.target_date ASC NULLS LAST;
