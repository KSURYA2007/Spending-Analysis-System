-- =============================================================================
-- Project:     SpendWise - Smart Financial Risk Detection System
-- File:        03_insert_sample_data.sql
-- Purpose:     Insert realistic sample data for 4 users (INR currency)
-- Database:    spendwise_db
--
-- EXECUTION NOTE:
-- Run AFTER 02_create_tables.sql and 05_indexes.sql while connected to
-- `spendwise_db`. Uses subqueries instead of hardcoded identity IDs so that
-- foreign keys always resolve reliably.
--
-- SECURITY NOTE:
-- password_hash values below are clearly labeled PLACEHOLDER strings only.
-- Never store plaintext passwords or reuse placeholder hashes in production.
-- In Node.js, generate real hashes with bcrypt or argon2 before INSERT.
--
-- PROBLEM STATEMENT SCENARIO INCLUDED:
-- Aarav Sharma (Dec 2026):
--   Monthly Income:     INR 12,000.00
--   Monthly Budget:     INR 10,000.00
--   Total Expenses:     INR  8,500.00 (85.00% budget utilisation)
--   Remaining Balance:  INR  3,500.00
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. USERS (4 realistic profiles)
-- =============================================================================
INSERT INTO users (
    full_name,
    email,
    password_hash,
    role,
    currency_code,
    monthly_income_expected,
    income_day
)
VALUES
    (
        'Aarav Sharma',
        'aarav.sharma@spendwise.example',
        '$2b$10$PLACEHOLDER_HASH_NOT_FOR_PRODUCTION_AARAV_00000000001',
        'student',
        'INR',
        12000.00,
        1
    ),
    (
        'Priya Nair',
        'priya.nair@spendwise.example',
        '$2b$10$PLACEHOLDER_HASH_NOT_FOR_PRODUCTION_PRIYA_00000000002',
        'employee',
        'INR',
        55000.00,
        1
    ),
    (
        'Rohan Verma',
        'rohan.verma@spendwise.example',
        '$2b$10$PLACEHOLDER_HASH_NOT_FOR_PRODUCTION_ROHAN_00000000003',
        'employee',
        'INR',
        35000.00,
        5
    ),
    (
        'Meera Iyer',
        'meera.iyer@spendwise.example',
        '$2b$10$PLACEHOLDER_HASH_NOT_FOR_PRODUCTION_MEERA_00000000004',
        'freelancer',
        'INR',
        40000.00,
        10
    )
ON CONFLICT (email) DO NOTHING;

-- =============================================================================
-- 2. CATEGORIES (Global defaults + Meera's custom categories)
-- =============================================================================
INSERT INTO categories (user_id, category_name, category_type, description, is_default)
VALUES
    -- Default Income Categories
    (NULL, 'Salary',              'income',  'Monthly employment salary',                          TRUE),
    (NULL, 'Allowance / Stipend', 'income',  'Monthly family allowance or internship stipend',     TRUE),
    (NULL, 'Freelance',           'income',  'Contract or project-based freelance earnings',       TRUE),
    (NULL, 'Scholarship',         'income',  'Academic scholarship or financial aid',              TRUE),
    (NULL, 'Gift / Bonus',        'income',  'Festive gifts, refunds, or performance bonuses',     TRUE),
    (NULL, 'Other Income',        'income',  'Miscellaneous income sources',                       TRUE),

    -- Default Expense Categories
    (NULL, 'Food',                'expense', 'Groceries, canteen, dining out, and food delivery',  TRUE),
    (NULL, 'Travel',              'expense', 'Metro, bus, fuel, cab rides, and intercity travel',  TRUE),
    (NULL, 'Shopping',            'expense', 'Clothing, gadgets, accessories, and online orders',  TRUE),
    (NULL, 'Education',           'expense', 'Textbooks, courses, tuition, and lab materials',     TRUE),
    (NULL, 'Entertainment',       'expense', 'Movies, streaming, games, and leisure activities',   TRUE),
    (NULL, 'Rent / Housing',      'expense', 'Hostel fees, PG rent, or apartment rent',            TRUE),
    (NULL, 'Utilities & Bills',   'expense', 'Electricity, internet, mobile recharge, and water',  TRUE),
    (NULL, 'Subscriptions',       'expense', 'Recurring apps, cloud storage, and memberships',     TRUE),
    (NULL, 'Healthcare',          'expense', 'Medicines, doctor visits, gym, and insurance',       TRUE),
    (NULL, 'Other Expense',       'expense', 'Miscellaneous uncategorized expenses',               TRUE)
ON CONFLICT DO NOTHING;

-- Custom user-specific categories for Meera Iyer (freelancer)
INSERT INTO categories (user_id, category_name, category_type, description, is_default)
VALUES
    (
        (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'),
        'Client Retainer',
        'income',
        'Recurring monthly retainer fees from design clients',
        FALSE
    ),
    (
        (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'),
        'Software Tools',
        'expense',
        'Design suites, SaaS plugins, and domain renewals',
        FALSE
    )
ON CONFLICT DO NOTHING;

-- =============================================================================
-- 3. RECURRING PAYMENTS
-- Inserted before transactions so recurring transactions can reference them.
-- =============================================================================
INSERT INTO recurring_payments (
    user_id,
    category_id,
    title,
    amount,
    frequency,
    start_date,
    next_due_date,
    payment_method,
    auto_pay,
    last_paid_date,
    last_reviewed_at,
    status,
    is_essential,
    notes
)
VALUES
    -- Aarav Sharma (student)
    (
        (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel' AND category_type = 'expense'),
        'Metro Smart Card Pass',
        350.00, 'monthly', '2026-07-01', '2027-01-01', 'upi', TRUE,
        '2026-12-01', '2026-12-01 10:00:00+05:30', 'active', TRUE,
        'Daily college commute pass'
    ),
    (
        (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Entertainment' AND category_type = 'expense'),
        'Student Streaming Plan',
        199.00, 'monthly', '2026-05-05', '2027-01-05', 'upi', TRUE,
        '2026-12-05', '2026-10-15 18:30:00+05:30', 'active', FALSE,
        'Video streaming mobile plan'
    ),
    (
        (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions' AND category_type = 'expense'),
        'Cloud Storage 100GB',
        130.00, 'monthly', '2026-03-06', '2027-01-06', 'debit_card', TRUE,
        '2026-12-06', '2026-06-10 12:00:00+05:30', 'active', FALSE,
        'Not reviewed for over 6 months - candidate for subscription leak review'
    ),

    -- Priya Nair (employee)
    (
        (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Rent / Housing' AND category_type = 'expense'),
        'Apartment Rent',
        15000.00, 'monthly', '2026-01-01', '2027-01-01', 'bank_transfer', FALSE,
        '2026-12-01', '2026-12-01 09:00:00+05:30', 'active', TRUE,
        '1BHK apartment rent'
    ),
    (
        (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Utilities & Bills' AND category_type = 'expense'),
        'Fiber Broadband',
        799.00, 'monthly', '2026-02-05', '2027-01-05', 'upi', TRUE,
        '2026-12-05', '2026-12-05 11:00:00+05:30', 'active', TRUE,
        'Home internet connection'
    ),
    (
        (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Healthcare' AND category_type = 'expense'),
        'Fitness Gym Membership',
        1500.00, 'monthly', '2026-04-02', '2027-01-02', 'credit_card', TRUE,
        '2026-12-02', '2026-12-02 07:30:00+05:30', 'active', FALSE,
        'Monthly gym plan'
    ),
    (
        (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Entertainment' AND category_type = 'expense'),
        'Music Streaming Plan',
        119.00, 'monthly', '2026-01-06', '2027-01-06', 'upi', TRUE,
        '2026-12-06', '2026-11-20 14:00:00+05:30', 'active', FALSE,
        'Individual audio streaming subscription'
    ),

    -- Rohan Verma (employee)
    (
        (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Rent / Housing' AND category_type = 'expense'),
        'PG Accommodation Rent',
        9500.00, 'monthly', '2026-01-05', '2027-01-05', 'upi', FALSE,
        '2026-12-05', '2026-12-05 08:45:00+05:30', 'active', TRUE,
        'Twin-sharing PG room rent'
    ),
    (
        (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions' AND category_type = 'expense'),
        'OTT Entertainment Bundle',
        649.00, 'monthly', '2026-02-07', '2027-01-07', 'credit_card', TRUE,
        '2026-12-07', '2026-08-01 20:00:00+05:30', 'active', FALSE,
        'Multi-platform OTT subscription'
    ),
    (
        (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions' AND category_type = 'expense'),
        'Cloud Gaming Pass',
        549.00, 'monthly', '2026-05-09', '2027-01-09', 'credit_card', TRUE,
        '2026-12-09', '2026-07-12 21:15:00+05:30', 'active', FALSE,
        'Auto-renewed gaming subscription - rarely used'
    ),

    -- Meera Iyer (freelancer)
    (
        (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id = (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example') AND category_name = 'Software Tools' AND category_type = 'expense'),
        'Design Suite Subscription',
        1699.00, 'monthly', '2026-01-04', '2027-01-04', 'credit_card', TRUE,
        '2026-12-04', '2026-12-04 10:30:00+05:30', 'active', TRUE,
        'Primary client design tool'
    ),
    (
        (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Healthcare' AND category_type = 'expense'),
        'Personal Health Insurance',
        1200.00, 'monthly', '2026-01-06', '2027-01-06', 'bank_transfer', TRUE,
        '2026-12-06', '2026-11-30 16:00:00+05:30', 'active', TRUE,
        'Monthly health insurance installment'
    );

-- =============================================================================
-- 4. BUDGETS (Overall monthly budgets + category-specific budgets)
-- =============================================================================
INSERT INTO budgets (
    user_id,
    category_id,
    budget_month,
    budget_year,
    allocated_amount,
    alert_threshold_pct,
    notes
)
VALUES
    -- Aarav Sharma (Nov & Dec 2026 overall = INR 10,000)
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), NULL, 11, 2026, 10000.00, 80.00, 'Overall November student budget'),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), NULL, 12, 2026, 10000.00, 80.00, 'Overall December student budget'),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'          AND category_type = 'expense'), 12, 2026, 3500.00, 80.00, 'Canteen, groceries, and dining out'),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'        AND category_type = 'expense'), 12, 2026, 1500.00, 80.00, 'Metro and weekend bus rides'),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping'      AND category_type = 'expense'), 12, 2026, 2000.00, 80.00, 'Monthly personal shopping cap'),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Education'     AND category_type = 'expense'), 12, 2026, 2000.00, 85.00, 'Books and lab supplies'),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Entertainment' AND category_type = 'expense'), 12, 2026, 1000.00, 80.00, 'Movies and streaming'),

    -- Priya Nair (Nov & Dec 2026 overall = INR 40,000)
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), NULL, 11, 2026, 40000.00, 80.00, 'Overall November budget'),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), NULL, 12, 2026, 40000.00, 80.00, 'Overall December budget'),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Rent / Housing'    AND category_type = 'expense'), 12, 2026, 15000.00, 100.00, 'Fixed monthly rent'),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'              AND category_type = 'expense'), 12, 2026,  7500.00,  80.00, 'Groceries and eating out'),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'            AND category_type = 'expense'), 12, 2026,  3500.00,  80.00, 'Commute and cabs'),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping'          AND category_type = 'expense'), 12, 2026,  5000.00,  80.00, 'Clothes and essentials'),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Utilities & Bills' AND category_type = 'expense'), 12, 2026,  3000.00,  85.00, 'Electricity and broadband'),

    -- Rohan Verma (Nov & Dec 2026 overall = INR 28,000)
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), NULL, 11, 2026, 28000.00, 80.00, 'Overall November budget'),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), NULL, 12, 2026, 28000.00, 80.00, 'Overall December budget'),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'     AND category_type = 'expense'), 12, 2026, 6000.00, 80.00, 'Target food spend'),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping' AND category_type = 'expense'), 12, 2026, 4500.00, 80.00, 'Target shopping spend'),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'   AND category_type = 'expense'), 12, 2026, 3000.00, 80.00, 'Target travel spend'),

    -- Meera Iyer (Dec 2026 overall = INR 30,000)
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), NULL, 12, 2026, 30000.00, 80.00, 'Overall December freelance budget'),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Rent / Housing' AND category_type = 'expense'), 12, 2026, 12000.00, 100.00, 'Studio and co-working share'),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'           AND category_type = 'expense'), 12, 2026,  6000.00,  80.00, 'Meals and groceries'),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id = (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example') AND category_name = 'Software Tools' AND category_type = 'expense'), 12, 2026, 2500.00, 85.00, 'Monthly SaaS budget')
ON CONFLICT DO NOTHING;

-- =============================================================================
-- 5. TRANSACTIONS
-- Exact totals reconcile with financial_health snapshots below.
-- =============================================================================

-- --- 5A. Aarav Sharma - November 2026 (Income: 12,000 | Expenses: 7,200) ---
INSERT INTO transactions (
    user_id, category_id, transaction_type, amount, transaction_date,
    description, payment_method, merchant_name, is_recurring, recurring_id,
    is_impulse_flagged, is_unusual_flagged
)
VALUES
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Allowance / Stipend' AND category_type = 'income'),  'income',  12000.00, '2026-11-01', 'Monthly student allowance',         'bank_transfer', 'Family Transfer',    FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'              AND category_type = 'expense'), 'expense',   350.00, '2026-11-01', 'Metro smart card monthly recharge', 'upi',           'City Metro',         TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Metro Smart Card Pass' AND user_id = (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Entertainment'       AND category_type = 'expense'), 'expense',   199.00, '2026-11-05', 'Student streaming subscription',    'upi',           'StreamBox',          TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Student Streaming Plan' AND user_id = (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions'       AND category_type = 'expense'), 'expense',   130.00, '2026-11-06', 'Cloud storage renewal',             'debit_card',    'CloudDrive',         TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Cloud Storage 100GB' AND user_id = (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'                AND category_type = 'expense'), 'expense',  1200.00, '2026-11-07', 'Mess & canteen meals (week 1-2)',   'upi',           'Campus Canteen',     FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Education'           AND category_type = 'expense'), 'expense',  1500.00, '2026-11-10', 'Programming reference books',       'debit_card',    'Academic Bookhouse', FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'              AND category_type = 'expense'), 'expense',   650.00, '2026-11-14', 'Intercity bus ticket',              'upi',           'State Express Bus',  FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'                AND category_type = 'expense'), 'expense',   950.00, '2026-11-18', 'Groceries & snacks',                'cash',          'Local Mart',         FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping'            AND category_type = 'expense'), 'expense',  1400.00, '2026-11-21', 'Winter sweatshirt & stationery',    'upi',           'FashionHub',         FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'                AND category_type = 'expense'), 'expense',   650.00, '2026-11-25', 'Dinner with hostel friends',        'upi',           'Spice Corner',       FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Entertainment'       AND category_type = 'expense'), 'expense',   171.00, '2026-11-28', 'Matinee movie ticket',              'wallet',        'CinePlex',           FALSE, NULL, FALSE, FALSE);

-- --- 5B. Aarav Sharma - December 2026 (Income: 12,000 | Expenses: 8,500 | 85% budget) ---
INSERT INTO transactions (
    user_id, category_id, transaction_type, amount, transaction_date,
    description, payment_method, merchant_name, is_recurring, recurring_id,
    is_impulse_flagged, is_unusual_flagged
)
VALUES
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Allowance / Stipend' AND category_type = 'income'),  'income',  12000.00, '2026-12-01', 'Monthly student allowance',         'bank_transfer', 'Family Transfer',    FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'              AND category_type = 'expense'), 'expense',   350.00, '2026-12-01', 'Metro smart card monthly recharge', 'upi',           'City Metro',         TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Metro Smart Card Pass' AND user_id = (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'                AND category_type = 'expense'), 'expense',   650.00, '2026-12-02', 'Hostel canteen & breakfast',        'upi',           'Campus Canteen',     FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Education'           AND category_type = 'expense'), 'expense',  1200.00, '2026-12-03', 'Database Systems textbooks',        'debit_card',    'Academic Bookhouse', FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping'            AND category_type = 'expense'), 'expense',   600.00, '2026-12-04', 'Casual t-shirt online order',       'upi',           'StyleKart',          FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'                AND category_type = 'expense'), 'expense',   420.00, '2026-12-05', 'Late-night food delivery',          'upi',           'QuickBite',          FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Entertainment'       AND category_type = 'expense'), 'expense',   199.00, '2026-12-05', 'Student streaming subscription',    'upi',           'StreamBox',          TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Student Streaming Plan' AND user_id = (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions'       AND category_type = 'expense'), 'expense',   130.00, '2026-12-06', 'Cloud storage renewal',             'debit_card',    'CloudDrive',         TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Cloud Storage 100GB' AND user_id = (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Education'           AND category_type = 'expense'), 'expense',   400.00, '2026-12-08', 'Lab manual & printouts',            'cash',          'Campus Printshop',   FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'                AND category_type = 'expense'), 'expense',   580.00, '2026-12-09', 'Cafe study session snacks',         'upi',           'BrewHouse',          FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping'            AND category_type = 'expense'), 'expense',  1800.00, '2026-12-10', 'Wireless headphones (flash sale)',  'credit_card',   'ElectroMart',        FALSE, NULL, TRUE,  TRUE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'              AND category_type = 'expense'), 'expense',   800.00, '2026-12-11', 'Weekend bus ticket home',           'upi',           'State Express Bus',  FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'                AND category_type = 'expense'), 'expense',  1070.00, '2026-12-12', 'Weekend group dinner & treats',     'upi',           'Urban Tandoor',      FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Entertainment'       AND category_type = 'expense'), 'expense',   301.00, '2026-12-13', 'Movie & popcorn combo',             'wallet',        'CinePlex',           FALSE, NULL, FALSE, FALSE);

-- --- 5C. Priya Nair - November 2026 (Income: 63,000 | Expenses: 30,368) ---
INSERT INTO transactions (
    user_id, category_id, transaction_type, amount, transaction_date,
    description, payment_method, merchant_name, is_recurring, recurring_id,
    is_impulse_flagged, is_unusual_flagged
)
VALUES
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Salary'            AND category_type = 'income'),  'income',  55000.00, '2026-11-01', 'Monthly software engineer salary', 'bank_transfer', 'Acme Tech Ltd',    FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Freelance'         AND category_type = 'income'),  'income',   8000.00, '2026-11-15', 'Weekend API code review gig',      'bank_transfer', 'Startup Client',   FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Rent / Housing'    AND category_type = 'expense'), 'expense', 15000.00, '2026-11-01', 'Monthly apartment rent',           'bank_transfer', 'Property Owner',   TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Apartment Rent' AND user_id = (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Healthcare'        AND category_type = 'expense'), 'expense',  1500.00, '2026-11-02', 'Gym membership',                   'credit_card',   'FitZone Gym',      TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Fitness Gym Membership' AND user_id = (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Utilities & Bills' AND category_type = 'expense'), 'expense',   799.00, '2026-11-05', 'Broadband monthly bill',           'upi',           'FiberNet',         TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Fiber Broadband' AND user_id = (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Entertainment'     AND category_type = 'expense'), 'expense',   119.00, '2026-11-06', 'Music streaming renewal',          'upi',           'SoundWave',        TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Music Streaming Plan' AND user_id = (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'              AND category_type = 'expense'), 'expense',  4200.00, '2026-11-08', 'Monthly supermarket groceries',    'debit_card',    'FreshMart',        FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Utilities & Bills' AND category_type = 'expense'), 'expense',  1450.00, '2026-11-10', 'Electricity bill',                 'upi',           'City Power',       FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'            AND category_type = 'expense'), 'expense',  2400.00, '2026-11-14', 'Fuel and cab rides',               'credit_card',   'City Fuel',        FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping'          AND category_type = 'expense'), 'expense',  2800.00, '2026-11-18', 'Workwear & home items',            'credit_card',   'RetailPlus',       FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'              AND category_type = 'expense'), 'expense',  2100.00, '2026-11-22', 'Family dinner & cafes',            'upi',           'Green Bistro',     FALSE, NULL, FALSE, FALSE);

-- --- 5D. Priya Nair - December 2026 (Income: 55,000 | Expenses: 30,788) ---
INSERT INTO transactions (
    user_id, category_id, transaction_type, amount, transaction_date,
    description, payment_method, merchant_name, is_recurring, recurring_id,
    is_impulse_flagged, is_unusual_flagged
)
VALUES
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Salary'            AND category_type = 'income'),  'income',  55000.00, '2026-12-01', 'Monthly software engineer salary', 'bank_transfer', 'Acme Tech Ltd',    FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Rent / Housing'    AND category_type = 'expense'), 'expense', 15000.00, '2026-12-01', 'Monthly apartment rent',           'bank_transfer', 'Property Owner',   TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Apartment Rent' AND user_id = (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Healthcare'        AND category_type = 'expense'), 'expense',  1500.00, '2026-12-02', 'Gym membership',                   'credit_card',   'FitZone Gym',      TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Fitness Gym Membership' AND user_id = (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Utilities & Bills' AND category_type = 'expense'), 'expense',   799.00, '2026-12-05', 'Broadband monthly bill',           'upi',           'FiberNet',         TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Fiber Broadband' AND user_id = (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Entertainment'     AND category_type = 'expense'), 'expense',   119.00, '2026-12-06', 'Music streaming renewal',          'upi',           'SoundWave',        TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Music Streaming Plan' AND user_id = (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'              AND category_type = 'expense'), 'expense',  3850.00, '2026-12-07', 'Monthly supermarket groceries',    'debit_card',    'FreshMart',        FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Utilities & Bills' AND category_type = 'expense'), 'expense',  1320.00, '2026-12-10', 'Electricity bill',                 'upi',           'City Power',       FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'            AND category_type = 'expense'), 'expense',  2600.00, '2026-12-15', 'Fuel & airport cab',               'credit_card',   'City Fuel',        FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping'          AND category_type = 'expense'), 'expense',  3400.00, '2026-12-19', 'Winter gifts for family',          'credit_card',   'RetailPlus',       FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'              AND category_type = 'expense'), 'expense',  2200.00, '2026-12-20', 'Holiday brunch & groceries',       'upi',           'Green Bistro',     FALSE, NULL, FALSE, FALSE);

-- --- 5E. Rohan Verma - November 2026 (Income: 35,000 | Expenses: 27,100) ---
INSERT INTO transactions (
    user_id, category_id, transaction_type, amount, transaction_date,
    description, payment_method, merchant_name, is_recurring, recurring_id,
    is_impulse_flagged, is_unusual_flagged
)
VALUES
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Salary'         AND category_type = 'income'),  'income',  35000.00, '2026-11-05', 'Monthly salary',                   'bank_transfer', 'BrightOps Pvt Ltd', FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Rent / Housing' AND category_type = 'expense'), 'expense',  9500.00, '2026-11-05', 'PG accommodation rent',            'upi',           'Metro PG',          TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'PG Accommodation Rent' AND user_id = (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions'  AND category_type = 'expense'), 'expense',   649.00, '2026-11-07', 'OTT entertainment bundle',         'credit_card',   'StreamAll',         TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'OTT Entertainment Bundle' AND user_id = (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions'  AND category_type = 'expense'), 'expense',   549.00, '2026-11-09', 'Cloud gaming pass',                'credit_card',   'GameCloud',         TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Cloud Gaming Pass' AND user_id = (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Education'      AND category_type = 'expense'), 'expense',  2902.00, '2026-11-10', 'Online certification course',      'debit_card',    'LearnPro',          FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'         AND category_type = 'expense'), 'expense',  3100.00, '2026-11-12', 'Fuel & ride-hailing trips',        'upi',           'QuickCab',          FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'           AND category_type = 'expense'), 'expense',  6200.00, '2026-11-16', 'Food delivery & dining out',       'upi',           'QuickBite',         FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping'       AND category_type = 'expense'), 'expense',  4200.00, '2026-11-20', 'Apparel & shoes',                  'credit_card',   'StyleKart',         FALSE, NULL, FALSE, FALSE);

-- --- 5F. Rohan Verma - December 2026 (Income: 35,000 | Expenses: 31,200 | 111.43% budget) ---
INSERT INTO transactions (
    user_id, category_id, transaction_type, amount, transaction_date,
    description, payment_method, merchant_name, is_recurring, recurring_id,
    is_impulse_flagged, is_unusual_flagged
)
VALUES
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Salary'         AND category_type = 'income'),  'income',  35000.00, '2026-12-05', 'Monthly salary',                   'bank_transfer', 'BrightOps Pvt Ltd', FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Rent / Housing' AND category_type = 'expense'), 'expense',  9500.00, '2026-12-05', 'PG accommodation rent',            'upi',           'Metro PG',          TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'PG Accommodation Rent' AND user_id = (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions'  AND category_type = 'expense'), 'expense',   649.00, '2026-12-07', 'OTT entertainment bundle',         'credit_card',   'StreamAll',         TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'OTT Entertainment Bundle' AND user_id = (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions'  AND category_type = 'expense'), 'expense',   549.00, '2026-12-09', 'Cloud gaming pass',                'credit_card',   'GameCloud',         TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Cloud Gaming Pass' AND user_id = (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'           AND category_type = 'expense'), 'expense',  4600.00, '2026-12-12', 'Frequent takeout & restaurant',    'upi',           'QuickBite',         FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'         AND category_type = 'expense'), 'expense',  3000.00, '2026-12-14', 'Weekend trip & fuel',              'upi',           'QuickCab',          FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping'       AND category_type = 'expense'), 'expense',  6400.00, '2026-12-16', 'Limited edition sneakers',         'credit_card',   'SneakVault',        FALSE, NULL, TRUE,  TRUE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping'       AND category_type = 'expense'), 'expense',  3400.00, '2026-12-21', 'Smartwatch accessories & jacket',  'credit_card',   'ElectroMart',       FALSE, NULL, FALSE, TRUE),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'           AND category_type = 'expense'), 'expense',  3102.00, '2026-12-23', 'Party dinners & food delivery',    'upi',           'Urban Tandoor',     FALSE, NULL, FALSE, FALSE);

-- --- 5G. Meera Iyer - December 2026 (Income: 42,000 | Expenses: 24,800) ---
INSERT INTO transactions (
    user_id, category_id, transaction_type, amount, transaction_date,
    description, payment_method, merchant_name, is_recurring, recurring_id,
    is_impulse_flagged, is_unusual_flagged
)
VALUES
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id = (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example') AND category_name = 'Client Retainer' AND category_type = 'income'),  'income',  28000.00, '2026-12-10', 'Monthly UI/UX retainer payment', 'bank_transfer', 'PixelWorks Studio', FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Freelance'       AND category_type = 'income'),                                                                           'income',  14000.00, '2026-12-18', 'Landing page redesign project',  'bank_transfer', 'FinTech Client',    FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Rent / Housing'  AND category_type = 'expense'),                                                                          'expense', 12000.00, '2026-12-02', 'Studio & co-working desk rent',  'bank_transfer', 'WorkSpace Hub',     FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id = (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example') AND category_name = 'Software Tools' AND category_type = 'expense'), 'expense',  1699.00, '2026-12-04', 'Design suite monthly plan',      'credit_card',   'CreativeSoft',      TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Design Suite Subscription' AND user_id = (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Healthcare'      AND category_type = 'expense'),                                                                          'expense',  1200.00, '2026-12-06', 'Health insurance premium',       'bank_transfer', 'CareShield Insure', TRUE,  (SELECT recurring_id FROM recurring_payments WHERE title = 'Personal Health Insurance' AND user_id = (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example')), FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food'            AND category_type = 'expense'),                                                                          'expense',  5400.00, '2026-12-14', 'Groceries & cafe lunches',       'upi',           'FreshMart',         FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel'          AND category_type = 'expense'),                                                                          'expense',  2101.00, '2026-12-17', 'Client meeting commute',         'upi',           'QuickCab',          FALSE, NULL, FALSE, FALSE),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Education'       AND category_type = 'expense'),                                                                          'expense',  2400.00, '2026-12-19', 'Design systems workshop',        'debit_card',    'DesignGuild',       FALSE, NULL, FALSE, FALSE);

-- =============================================================================
-- 6. RISK ALERTS (All 7 alert types demonstrated)
-- =============================================================================
INSERT INTO risk_alerts (
    user_id,
    category_id,
    transaction_id,
    budget_id,
    recurring_id,
    alert_type,
    severity,
    title,
    message,
    suggestion,
    metric_value,
    threshold_value,
    alert_period_month,
    alert_period_year,
    is_read,
    is_resolved,
    resolved_at,
    detected_at
)
VALUES
    -- Aarav Sharma: 85% overall budget used (from problem statement example)
    (
        (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'),
        NULL,
        NULL,
        (SELECT budget_id FROM budgets WHERE user_id = (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example') AND category_id IS NULL AND budget_month = 12 AND budget_year = 2026),
        NULL,
        'budget_threshold', 'high',
        '85% of Monthly Budget Used',
        'You have already used 85% (INR 8,500.00) of your INR 10,000.00 December budget with over half the month remaining.',
        'Pause non-essential shopping and dining out so your remaining INR 3,500.00 balance lasts until Jan 1.',
        85.00, 80.00, 12, 2026,
        FALSE, FALSE, NULL, '2026-12-13 20:00:00+05:30'
    ),
    -- Aarav Sharma: Shopping overspent
    (
        (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping' AND category_type = 'expense'),
        NULL,
        (SELECT budget_id FROM budgets WHERE user_id = (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example') AND category_id = (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping' AND category_type = 'expense') AND budget_month = 12 AND budget_year = 2026),
        NULL,
        'overspending', 'high',
        'Shopping Budget Exceeded',
        'Your December shopping expenses (INR 2,400.00) have exceeded your INR 2,000.00 category budget by INR 400.00.',
        'Avoid additional shopping purchases this month and rebalance funds from underused categories.',
        2400.00, 2000.00, 12, 2026,
        FALSE, FALSE, NULL, '2026-12-10 21:00:00+05:30'
    ),
    -- Aarav Sharma: Impulse purchase
    (
        (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping' AND category_type = 'expense'),
        (SELECT transaction_id FROM transactions WHERE user_id = (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example') AND description = 'Wireless headphones (flash sale)' LIMIT 1),
        NULL,
        NULL,
        'impulse_purchase', 'medium',
        'Potential Impulse Purchase Detected',
        'A single INR 1,800.00 purchase consumed 18% of your monthly budget and 15% of your monthly income.',
        'Apply a 24-hour cooling-off rule before flash-sale purchases over INR 1,000.',
        1800.00, 1500.00, 12, 2026,
        TRUE, FALSE, NULL, '2026-12-10 21:05:00+05:30'
    ),
    -- Aarav Sharma: Balance exhaustion prediction
    (
        (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'),
        NULL, NULL, NULL, NULL,
        'balance_exhaustion', 'high',
        'Balance May Exhaust Early',
        'At your current December spending rate (INR 653.85/day), your remaining INR 3,500.00 balance may run out in ~5 days, before your Jan 1 allowance.',
        'Cap daily spending to under INR 195/day for the remaining 18 days of December.',
        653.85, 194.44, 12, 2026,
        FALSE, FALSE, NULL, '2026-12-14 09:00:00+05:30'
    ),
    -- Aarav Sharma: Subscription leak
    (
        (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions' AND category_type = 'expense'),
        NULL, NULL,
        (SELECT recurring_id FROM recurring_payments WHERE title = 'Cloud Storage 100GB' AND user_id = (SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example')),
        'subscription_leak', 'low',
        'Unreviewed Subscription Detected',
        'Cloud Storage 100GB (INR 130.00/month) has not been reviewed in over 6 months.',
        'Verify whether you still need paid storage; cancelling saves INR 1,560.00 per year.',
        130.00, 60.00, 12, 2026,
        FALSE, FALSE, NULL, '2026-12-15 10:00:00+05:30'
    ),

    -- Priya Nair: Resolved low-severity spending pattern alert (Nov)
    (
        (SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food' AND category_type = 'expense'),
        NULL, NULL, NULL,
        'spending_pattern', 'low',
        'Slightly Higher Dining Spend',
        'Food expenses were slightly higher during the second week of November.',
        'Keep weekday meal prep consistent to maintain your strong savings rate.',
        6300.00, 6000.00, 11, 2026,
        TRUE, TRUE, '2026-11-30 18:00:00+05:30', '2026-11-23 11:00:00+05:30'
    ),

    -- Rohan Verma: Critical overspending
    (
        (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'),
        NULL, NULL,
        (SELECT budget_id FROM budgets WHERE user_id = (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example') AND category_id IS NULL AND budget_month = 12 AND budget_year = 2026),
        NULL,
        'overspending', 'critical',
        'Overall Monthly Budget Exceeded',
        'Your December expenses (INR 31,200.00) exceeded your INR 28,000.00 budget by INR 3,200.00 (111.43% utilisation).',
        'Freeze discretionary spending immediately and reserve your remaining INR 3,800.00 for essentials until Jan 5.',
        31200.00, 28000.00, 12, 2026,
        FALSE, FALSE, NULL, '2026-12-23 22:00:00+05:30'
    ),
    -- Rohan Verma: Unusual shopping expense
    (
        (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Shopping' AND category_type = 'expense'),
        (SELECT transaction_id FROM transactions WHERE user_id = (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example') AND description = 'Limited edition sneakers' LIMIT 1),
        NULL, NULL,
        'unusual_expense', 'high',
        'Sharp Increase in Shopping Spend',
        'Your December shopping expenses (INR 9,800.00) are 133% higher than November (INR 4,200.00).',
        'Review credit card purchases and delay non-urgent shopping until next billing cycle.',
        9800.00, 4200.00, 12, 2026,
        FALSE, FALSE, NULL, '2026-12-21 19:30:00+05:30'
    ),
    -- Rohan Verma: Subscription leak
    (
        (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Subscriptions' AND category_type = 'expense'),
        NULL, NULL,
        (SELECT recurring_id FROM recurring_payments WHERE title = 'Cloud Gaming Pass' AND user_id = (SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example')),
        'subscription_leak', 'medium',
        'Unused Gaming Subscription Cost',
        'Cloud Gaming Pass (INR 549.00/month) has not been reviewed since July 2026.',
        'Consider pausing or cancelling unused subscriptions to free up INR 6,588.00/year.',
        549.00, 60.00, 12, 2026,
        FALSE, FALSE, NULL, '2026-12-18 12:00:00+05:30'
    ),

    -- Meera Iyer: Spending pattern
    (
        (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'),
        (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food' AND category_type = 'expense'),
        NULL,
        (SELECT budget_id FROM budgets WHERE user_id = (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example') AND category_id = (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Food' AND category_type = 'expense') AND budget_month = 12 AND budget_year = 2026),
        NULL,
        'spending_pattern', 'medium',
        'Food Budget Approaching Limit',
        'Food spending has reached INR 5,400.00 (90% of your INR 6,000.00 December budget).',
        'Limit cafe lunches for the rest of December to stay within your target budget.',
        90.00, 80.00, 12, 2026,
        FALSE, FALSE, NULL, '2026-12-20 15:00:00+05:30'
    );

-- =============================================================================
-- 7. FINANCIAL HEALTH SCORES (Exact totals reconciled with transactions)
-- =============================================================================
INSERT INTO financial_health (
    user_id,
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
    summary_note
)
VALUES
    -- Aarav Sharma
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), 11, 2026, 78.50, 'good',      72.00, 40.00, 82.00, 0, 12000.00,  7200.00,  4800.00, 'Balanced student spending with 40% savings rate.'),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), 12, 2026, 54.00, 'high_risk', 85.00, 29.17, 48.00, 1, 12000.00,  8500.00,  3500.00, '85% of monthly budget already used early in the month; impulse headphone purchase increased risk.'),

    -- Priya Nair
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'),   11, 2026, 86.25, 'excellent', 75.92, 51.80, 90.00, 0, 63000.00, 30368.00, 32632.00, 'Strong savings discipline boosted by freelance income.'),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'),   12, 2026, 84.50, 'excellent', 76.97, 44.02, 88.00, 0, 55000.00, 30788.00, 24212.00, 'Consistent spending and well within monthly budget limits.'),

    -- Rohan Verma
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'),  11, 2026, 63.00, 'moderate',  96.79, 22.57, 65.00, 0, 35000.00, 27100.00,  7900.00, 'Close to monthly budget cap; watch discretionary expenses.'),
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'),  12, 2026, 34.50, 'critical', 111.43, 10.86, 35.00, 2, 35000.00, 31200.00,  3800.00, 'Exceeded monthly budget by INR 3,200 with sharp shopping spike.'),

    -- Meera Iyer
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'),   12, 2026, 74.80, 'good',      82.67, 40.95, 76.00, 0, 42000.00, 24800.00, 17200.00, 'Healthy cash flow and savings rate; monitor food category budget.')
ON CONFLICT (user_id, score_month, score_year) DO NOTHING;

-- =============================================================================
-- 8. SAVINGS GOALS
-- =============================================================================
INSERT INTO savings_goals (
    user_id,
    category_id,
    goal_name,
    description,
    target_amount,
    current_amount,
    start_date,
    target_date,
    priority,
    status
)
VALUES
    -- Aarav Sharma
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Education' AND category_type = 'expense'), 'Laptop Upgrade Fund',     'Save for a lightweight coding laptop before final year', 45000.00,  12500.00, '2026-06-01', '2027-08-01', 'high',   'active'),
    ((SELECT user_id FROM users WHERE email = 'aarav.sharma@spendwise.example'), NULL,                                                                                                                     'Emergency Hostel Fund',   'Small buffer for unexpected academic or medical costs',  10000.00,   4200.00, '2026-08-15', '2027-03-31', 'medium', 'active'),

    -- Priya Nair
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'),   NULL,                                                                                                                     '6-Month Emergency Fund',  'Liquid safety cushion covering 6 months of essentials', 200000.00, 120000.00, '2026-01-01', '2027-06-30', 'high',   'active'),
    ((SELECT user_id FROM users WHERE email = 'priya.nair@spendwise.example'),   (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel' AND category_type = 'expense'),    'Europe Vacation 2027',    'Planned annual holiday trip',                           150000.00,  65000.00, '2026-03-01', '2027-10-15', 'medium', 'active'),

    -- Rohan Verma
    ((SELECT user_id FROM users WHERE email = 'rohan.verma@spendwise.example'),  (SELECT category_id FROM categories WHERE user_id IS NULL AND category_name = 'Travel' AND category_type = 'expense'),    'Commuter Bike Down Pay',  'Down payment to cut daily cab expenses',                 30000.00,   6000.00, '2026-09-01', '2027-05-31', 'high',   'active'),

    -- Meera Iyer
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'),   NULL,                                                                                                                     'Annual Tax Reserve',      'Set aside advance income tax for freelance earnings',    60000.00,  32000.00, '2026-04-01', '2027-03-15', 'high',   'active'),
    ((SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example'),   (SELECT category_id FROM categories WHERE user_id = (SELECT user_id FROM users WHERE email = 'meera.iyer@spendwise.example') AND category_name = 'Software Tools' AND category_type = 'expense'), 'Studio Monitor Setup', 'External 27-inch calibrated display for UI work', 25000.00, 25000.00, '2026-05-01', '2026-12-01', 'low', 'completed');

COMMIT;
