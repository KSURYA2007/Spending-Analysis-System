# SpendWise Database Relationships & Schema Documentation

**Database Name:** Supabase project's `postgres` database (or local `spendwise_db`)
**RDBMS:** PostgreSQL (13+ recommended; compatible with 12+)  
**Tables:** 8 core tables  

---

## 1. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ CATEGORIES : "creates custom"
    USERS ||--o{ TRANSACTIONS : "records"
    USERS ||--o{ BUDGETS : "sets"
    USERS ||--o{ RECURRING_PAYMENTS : "schedules"
    USERS ||--o{ RISK_ALERTS : "receives"
    USERS ||--o{ FINANCIAL_HEALTH : "tracks monthly"
    USERS ||--o{ SAVINGS_GOALS : "plans"

    CATEGORIES ||--o{ TRANSACTIONS : "classifies (id + type)"
    CATEGORIES ||--o{ BUDGETS : "caps (optional)"
    CATEGORIES ||--o{ RECURRING_PAYMENTS : "categorises"
    CATEGORIES ||--o{ RISK_ALERTS : "contextualises (optional)"
    CATEGORIES ||--o{ SAVINGS_GOALS : "tags (optional)"

    RECURRING_PAYMENTS ||--o{ TRANSACTIONS : "generates (optional)"
    RECURRING_PAYMENTS ||--o{ RISK_ALERTS : "triggers leak alert (optional)"

    TRANSACTIONS ||--o{ RISK_ALERTS : "triggers warning (optional)"
    BUDGETS ||--o{ RISK_ALERTS : "triggers alert (optional)"

    USERS {
        int user_id PK
        uuid auth_user_id FK "Supabase Auth user"
        varchar full_name
        varchar email UK
        varchar password_hash "nullable; Supabase Auth manages credentials"
        varchar role
        char currency_code
        numeric monthly_income_expected
        smallint income_day
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    CATEGORIES {
        int category_id PK
        int user_id FK "NULL = global default"
        varchar category_name
        varchar category_type "UK with category_id"
        varchar description
        boolean is_default
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    TRANSACTIONS {
        int transaction_id PK
        int user_id FK
        int category_id FK "composite with transaction_type"
        varchar transaction_type FK "composite with category_id"
        numeric amount
        date transaction_date
        varchar description
        varchar payment_method
        varchar merchant_name
        boolean is_recurring
        int recurring_id FK "nullable"
        text notes
        boolean is_impulse_flagged
        boolean is_unusual_flagged
        timestamptz created_at
        timestamptz updated_at
    }

    BUDGETS {
        int budget_id PK
        int user_id FK
        int category_id FK "NULL = overall budget"
        smallint budget_month
        smallint budget_year
        numeric allocated_amount
        numeric alert_threshold_pct
        varchar notes
        timestamptz created_at
        timestamptz updated_at
    }

    RECURRING_PAYMENTS {
        int recurring_id PK
        int user_id FK
        int category_id FK
        varchar title
        numeric amount
        varchar frequency
        date start_date
        date next_due_date
        date end_date
        varchar payment_method
        boolean auto_pay
        date last_paid_date
        timestamptz last_reviewed_at
        varchar status
        boolean is_essential
        varchar notes
        timestamptz created_at
        timestamptz updated_at
    }

    RISK_ALERTS {
        int alert_id PK
        int user_id FK
        int category_id FK "nullable"
        int transaction_id FK "nullable"
        int budget_id FK "nullable"
        int recurring_id FK "nullable"
        varchar alert_type
        varchar severity
        varchar title
        text message
        text suggestion
        numeric metric_value
        numeric threshold_value
        smallint alert_period_month
        smallint alert_period_year
        boolean is_read
        boolean is_resolved
        timestamptz resolved_at
        timestamptz detected_at
    }

    FINANCIAL_HEALTH {
        int health_id PK
        int user_id FK
        smallint score_month
        smallint score_year
        numeric overall_score
        varchar risk_level
        numeric budget_utilisation_pct
        numeric savings_pct
        numeric spending_consistency_score
        int unusual_expense_count
        numeric total_income
        numeric total_expenses
        numeric remaining_balance
        text summary_note
        timestamptz calculated_at
        timestamptz updated_at
    }

    SAVINGS_GOALS {
        int goal_id PK
        int user_id FK
        int category_id FK "nullable"
        varchar goal_name
        varchar description
        numeric target_amount
        numeric current_amount
        date start_date
        date target_date
        varchar priority
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }
```

---

## 2. Primary Keys & Unique Constraints

All primary keys use `INTEGER GENERATED ALWAYS AS IDENTITY` for PostgreSQL standards compliance and seamless JavaScript number handling in the Node.js `pg` driver.

| Table | Primary Key | Key Unique Constraints & Partial Unique Indexes |
| --- | --- | --- |
| `users` | `user_id` | `UNIQUE (email)` + partial/expression unique index `uq_users_email_lower` on `LOWER(email)` |
| `categories` | `category_id` | `UNIQUE (category_id, category_type)` (supports composite FK), `UNIQUE (user_id, category_name, category_type)`, plus case-insensitive partial unique indexes `uq_categories_default_name_type_lower` (`WHERE user_id IS NULL`) and `uq_categories_user_name_type_lower` (`WHERE user_id IS NOT NULL`) |
| `transactions` | `transaction_id` | None (multiple identical transactions on the same day are valid) |
| `budgets` | `budget_id` | `UNIQUE (user_id, category_id, budget_month, budget_year)` + partial unique index `uq_budgets_user_overall_period` (`WHERE category_id IS NULL`) |
| `recurring_payments` | `recurring_id` | None (a user may have multiple plans in the same category) |
| `risk_alerts` | `alert_id` | None (multiple alerts can be generated for the same entity over time) |
| `financial_health` | `health_id` | `UNIQUE (user_id, score_month, score_year)` (one monthly snapshot per user) |
| `savings_goals` | `goal_id` | None (a user can set multiple goals under the same category) |

---

## 3. Foreign Keys, Cardinalities & Referential Actions

| # | Child Table | Foreign Key Column(s) | Parent Table | Referenced Column(s) | Cardinality (Parent → Child) | `ON DELETE` | `ON UPDATE` | Rationale |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `categories` | `user_id` | `users` | `user_id` | `0..1 : 0..N` (optional) | `CASCADE` | `NO ACTION` | `NULL` marks global defaults; removing a user removes their private custom categories. |
| 2 | `transactions` | `user_id` | `users` | `user_id` | `1 : 0..N` | `CASCADE` | `NO ACTION` | Every transaction belongs to a user; account deletion removes their ledger. |
| 3 | `transactions` | `(category_id, transaction_type)` | `categories` | `(category_id, category_type)` | `1 : 0..N` | `RESTRICT` | `RESTRICT` | Guarantees an `expense` transaction can never use an `income` category (and vice versa). Prevents deleting in-use categories. |
| 4 | `transactions` | `recurring_id` | `recurring_payments` | `recurring_id` | `0..1 : 0..N` (optional) | `SET NULL` | `NO ACTION` | Preserves historical transactions if a recurring payment record is removed. |
| 5 | `budgets` | `user_id` | `users` | `user_id` | `1 : 0..N` | `CASCADE` | `NO ACTION` | Every budget belongs to a single user. |
| 6 | `budgets` | `category_id` | `categories` | `category_id` | `0..1 : 0..N` (optional) | `RESTRICT` | `NO ACTION` | `NULL` defines the overall monthly spending budget; prevents deleting categories referenced by budgets. |
| 7 | `recurring_payments` | `user_id` | `users` | `user_id` | `1 : 0..N` | `CASCADE` | `NO ACTION` | Every recurring payment belongs to a single user. |
| 8 | `recurring_payments` | `category_id` | `categories` | `category_id` | `1 : 0..N` | `RESTRICT` | `NO ACTION` | Prevents deleting categories assigned to active or historical recurring payments. |
| 9 | `risk_alerts` | `user_id` | `users` | `user_id` | `1 : 0..N` | `CASCADE` | `NO ACTION` | Every risk alert belongs to a single user. |
| 10 | `risk_alerts` | `category_id` | `categories` | `category_id` | `0..1 : 0..N` (optional) | `SET NULL` | `NO ACTION` | Retains alert history if an optional linked category is deleted. |
| 11 | `risk_alerts` | `transaction_id` | `transactions` | `transaction_id` | `0..1 : 0..N` (optional) | `SET NULL` | `NO ACTION` | Retains alert history if the triggering transaction is deleted. |
| 12 | `risk_alerts` | `budget_id` | `budgets` | `budget_id` | `0..1 : 0..N` (optional) | `SET NULL` | `NO ACTION` | Retains alert history if the triggering budget is removed. |
| 13 | `risk_alerts` | `recurring_id` | `recurring_payments` | `recurring_id` | `0..1 : 0..N` (optional) | `SET NULL` | `NO ACTION` | Retains alert history if a subscription is deleted. |
| 14 | `financial_health` | `user_id` | `users` | `user_id` | `1 : 0..N` | `CASCADE` | `NO ACTION` | Monthly health scores belong to a single user. |
| 15 | `savings_goals` | `user_id` | `users` | `user_id` | `1 : 0..N` | `CASCADE` | `NO ACTION` | Every savings goal belongs to a single user. |
| 16 | `savings_goals` | `category_id` | `categories` | `category_id` | `0..1 : 0..N` (optional) | `SET NULL` | `NO ACTION` | Goals can optionally link to a spending/saving category without blocking category cleanup. |

---

## 4. Key Architectural Decisions

1. **Global vs. Custom Categories (`categories.user_id IS NULL`)**
   - Default categories (`Food`, `Travel`, `Shopping`, `Education`, `Salary`, etc.) are stored once with `user_id = NULL` and `is_default = TRUE`, eliminating duplicate rows across users.
   - Users can still create personal custom categories (`user_id = <id>`, `is_default = FALSE`).
2. **Type-Safe Categorisation (Composite Foreign Key)**
   - `transactions (category_id, transaction_type)` references `categories (category_id, category_type)` so mismatched entries (such as logging `Salary` as an `expense`) are impossible at the database level.
3. **Overall + Category Monthly Budgets**
   - In `budgets`, `category_id IS NULL` represents the user's overall monthly spending budget (e.g., ₹10,000), while non-NULL rows represent category-specific caps (e.g., Food ₹3,500).
4. **PostgreSQL 12–17+ Compatibility for NULL Uniqueness**
   - Standard `UNIQUE` constraints treat `NULL` values as distinct in PostgreSQL < 15. Partial unique indexes in `05_indexes.sql` enforce uniqueness for `categories (WHERE user_id IS NULL)` and `budgets (WHERE category_id IS NULL)` on all modern PostgreSQL versions.
5. **Backend Ownership Enforcement**
   - Every user-owned table includes `user_id`. Optional cross-table links (for example, `transactions.recurring_id` or `risk_alerts.budget_id`) should always be validated by the Node.js API against the authenticated `user_id` so users can never reference another user's records.
