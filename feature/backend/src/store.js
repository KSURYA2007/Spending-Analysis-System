import { InputError } from "./finance.js";

const CATEGORY_NAMES = {
  expense: {
    food: ["Food", "Food & Dining"],
    travel: ["Travel", "Travel & Transit"],
    shopping: ["Shopping"],
    education: ["Education"],
    entertainment: ["Entertainment"],
    bills: ["Subscriptions", "Utilities & Bills", "Rent / Housing"],
    health: ["Healthcare", "Health & Wellness"],
    other: ["Other Expense", "Other"],
  },
  income: {
    allowance: ["Allowance / Stipend", "Allowance"],
    salary: ["Salary"],
    freelance: ["Freelance"],
    investment: ["Other Income", "Gift / Bonus"],
    refund: ["Other Income", "Gift / Bonus"],
    other: ["Other Income"],
  },
};

const FRONTEND_CATEGORIES = {
  expense: {
    food: ["food", "food & dining"],
    travel: ["travel", "travel & transit"],
    shopping: ["shopping"],
    education: ["education"],
    entertainment: ["entertainment"],
    bills: ["subscriptions", "utilities & bills", "rent / housing"],
    health: ["healthcare", "health & wellness"],
  },
  income: {
    allowance: ["allowance / stipend", "allowance"],
    salary: ["salary"],
    freelance: ["freelance"],
    investment: ["investment"],
    refund: ["refund"],
  },
};

function frontendCategory(type, databaseName) {
  const normalized = databaseName.trim().toLowerCase();
  for (const [id, names] of Object.entries(FRONTEND_CATEGORIES[type] ?? {})) {
    if (names.includes(normalized)) {
      return id;
    }
  }
  return "other";
}

function databaseCategoryNames(type, category) {
  const names = CATEGORY_NAMES[type]?.[category];
  if (names) {
    return names;
  }
  if (typeof category !== "string" || !category.trim()) {
    throw new InputError("category is required");
  }
  return [category.trim()];
}

function mapTransaction(row) {
  return {
    id: row.client_reference || `db:${row.transaction_id}`,
    type: row.transaction_type,
    amount: Number(row.amount),
    category: frontendCategory(row.transaction_type, row.category_name),
    title: row.description || "Transaction",
    note: row.notes || "",
    date: row.transaction_date,
    recurring: row.is_recurring,
  };
}

function mapBudget(row) {
  return {
    id: `db:${row.budget_id}`,
    month: `${row.budget_year}-${String(row.budget_month).padStart(2, "0")}`,
    category: row.category_name === null ? null : frontendCategory("expense", row.category_name),
    amount: Number(row.allocated_amount),
  };
}

export class PostgresStore {
  constructor(pool) {
    this.pool = pool;
  }

  async getOrCreateUser(authUser) {
    try {
      const result = await this.pool.query(
        `INSERT INTO users (auth_user_id, full_name, email, password_hash)
         VALUES ($1, $2, $3, NULL)
         ON CONFLICT (auth_user_id) DO UPDATE
         SET full_name = EXCLUDED.full_name,
             email = EXCLUDED.email,
             updated_at = CURRENT_TIMESTAMP
         RETURNING user_id, full_name, email, currency_code, created_at`,
        [authUser.id, authUser.name, authUser.email],
      );
      const row = result.rows[0];
      return {
        id: String(row.user_id),
        name: row.full_name,
        email: row.email,
        currency: row.currency_code,
        createdAt: row.created_at.toISOString(),
      };
    } catch (error) {
      if (error.code === "23505") {
        throw new InputError("An account profile already exists for this email address.");
      }
      throw error;
    }
  }

  async getUser(userId) {
    const result = await this.pool.query(
      `SELECT user_id, full_name, email, currency_code, created_at
       FROM users
       WHERE user_id = $1 AND is_active = TRUE`,
      [userId],
    );
    const row = result.rows[0];
    if (!row) {
      return null;
    }
    return {
      id: String(row.user_id),
      name: row.full_name,
      email: row.email,
      currency: row.currency_code,
      createdAt: row.created_at.toISOString(),
    };
  }

  async read(userId) {
    const [transactions, budgets, user] = await Promise.all([
      this.pool.query(
        `SELECT t.transaction_id, t.client_reference, t.transaction_type, t.amount,
                t.transaction_date::text AS transaction_date, t.description, t.notes,
                t.is_recurring, c.category_name
         FROM transactions t
         JOIN categories c ON c.category_id = t.category_id
         WHERE t.user_id = $1
         ORDER BY t.transaction_date DESC, t.transaction_id DESC`,
        [userId],
      ),
      this.pool.query(
        `SELECT b.budget_id, b.budget_month, b.budget_year, b.allocated_amount,
                c.category_name
         FROM budgets b
         LEFT JOIN categories c ON c.category_id = b.category_id
         WHERE b.user_id = $1
         ORDER BY b.budget_year, b.budget_month`,
        [userId],
      ),
      this.getUser(userId),
    ]);

    return {
      transactions: transactions.rows.map(mapTransaction),
      budgets: budgets.rows.map(mapBudget),
      currency: user?.currency ?? "INR",
    };
  }

  async update(userId, mutator) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const data = await this.#readWithClient(client, userId);
      const result = await mutator(data);
      await this.#saveTransactions(client, userId, data.transactions);
      await this.#saveBudgets(client, userId, data.budgets);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async #readWithClient(client, userId) {
    const transactions = await client.query(
      `SELECT t.transaction_id, t.client_reference, t.transaction_type, t.amount,
              t.transaction_date::text AS transaction_date, t.description, t.notes,
              t.is_recurring, c.category_name
       FROM transactions t
       JOIN categories c ON c.category_id = t.category_id
       WHERE t.user_id = $1
       ORDER BY t.transaction_date DESC, t.transaction_id DESC`,
      [userId],
    );
    const budgets = await client.query(
      `SELECT b.budget_id, b.budget_month, b.budget_year, b.allocated_amount,
              c.category_name
       FROM budgets b
       LEFT JOIN categories c ON c.category_id = b.category_id
       WHERE b.user_id = $1`,
      [userId],
    );
    const user = await client.query(
      "SELECT currency_code FROM users WHERE user_id = $1 AND is_active = TRUE",
      [userId],
    );

    return {
      transactions: transactions.rows.map(mapTransaction),
      budgets: budgets.rows.map(mapBudget),
      currency: user.rows[0]?.currency_code ?? "INR",
    };
  }

  async #categoryId(client, userId, type, category) {
    const names = databaseCategoryNames(type, category);
    const result = await client.query(
      `SELECT category_id
       FROM categories
       WHERE is_active = TRUE
         AND category_type = $1
         AND LOWER(category_name) = ANY($2::text[])
         AND (user_id = $3 OR user_id IS NULL)
       ORDER BY CASE WHEN user_id = $3 THEN 0 ELSE 1 END
       LIMIT 1`,
      [type, names.map((name) => name.toLowerCase()), userId],
    );
    if (result.rows[0]) {
      return result.rows[0].category_id;
    }

    const canonicalName = names[0];
    await client.query(
      `INSERT INTO categories (user_id, category_name, category_type, is_default)
       SELECT $1, $2::varchar(60), $3::varchar(10), FALSE
       WHERE NOT EXISTS (
         SELECT 1
         FROM categories
         WHERE user_id = $1
           AND category_type = $3
           AND LOWER(category_name) = LOWER($2::varchar(60))
       )`,
      [userId, canonicalName, type],
    );

    const created = await client.query(
      `SELECT category_id
       FROM categories
       WHERE is_active = TRUE
         AND category_type = $1
         AND LOWER(category_name) = LOWER($2)
         AND (user_id = $3 OR user_id IS NULL)
       ORDER BY CASE WHEN user_id = $3 THEN 0 ELSE 1 END
       LIMIT 1`,
      [type, canonicalName, userId],
    );
    if (!created.rows[0]) {
      throw new InputError(`category "${category}" is not available for ${type}`);
    }
    return created.rows[0].category_id;
  }

  async #saveTransactions(client, userId, transactions) {
    const references = [];
    for (const transaction of transactions) {
      const clientReference = String(transaction.id);
      if (clientReference.length > 100) {
        throw new InputError("transaction id must be at most 100 characters");
      }
      const categoryId = await this.#categoryId(client, userId, transaction.type, transaction.category);
      const values = [
        userId,
        clientReference,
        categoryId,
        transaction.type,
        transaction.amount,
        transaction.date,
        transaction.title,
        transaction.note,
        transaction.recurring,
      ];

      const databaseId = /^db:(\d+)$/.exec(clientReference);
      if (databaseId) {
        const updated = await client.query(
          `UPDATE transactions
           SET client_reference = $2, category_id = $3, transaction_type = $4,
               amount = $5, transaction_date = $6, description = $7, notes = $8,
               is_recurring = $9, updated_at = CURRENT_TIMESTAMP
           WHERE transaction_id = $1 AND user_id = $10
           RETURNING transaction_id`,
          [
            Number(databaseId[1]),
            clientReference,
            categoryId,
            transaction.type,
            transaction.amount,
            transaction.date,
            transaction.title,
            transaction.note,
            transaction.recurring,
            userId,
          ],
        );
        if (updated.rowCount === 0) {
          await this.#insertTransaction(client, values);
        }
      } else {
        await this.#insertTransaction(client, values);
      }
      references.push(clientReference);
    }

    await client.query(
      `DELETE FROM transactions
       WHERE user_id = $1
         AND (client_reference IS NULL OR NOT (client_reference = ANY($2::varchar[])))`,
      [userId, references],
    );
  }

  async #insertTransaction(client, values) {
    await client.query(
      `INSERT INTO transactions (
         user_id, client_reference, category_id, transaction_type, amount,
         transaction_date, description, notes, is_recurring
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (user_id, client_reference) WHERE client_reference IS NOT NULL
       DO UPDATE SET category_id = EXCLUDED.category_id,
                     transaction_type = EXCLUDED.transaction_type,
                     amount = EXCLUDED.amount,
                     transaction_date = EXCLUDED.transaction_date,
                     description = EXCLUDED.description,
                     notes = EXCLUDED.notes,
                     is_recurring = EXCLUDED.is_recurring,
                     updated_at = CURRENT_TIMESTAMP`,
      values,
    );
  }

  async #saveBudgets(client, userId, budgets) {
    await client.query("DELETE FROM budgets WHERE user_id = $1", [userId]);
    for (const budget of budgets) {
      const [year, month] = budget.month.split("-").map(Number);
      const categoryId = budget.category === null
        ? null
        : await this.#categoryId(client, userId, "expense", budget.category);
      if (categoryId === null) {
        await client.query(
          `INSERT INTO budgets (user_id, category_id, budget_month, budget_year, allocated_amount)
           VALUES ($1, NULL, $2, $3, $4)`,
          [userId, month, year, budget.amount],
        );
      } else {
        await client.query(
          `INSERT INTO budgets (user_id, category_id, budget_month, budget_year, allocated_amount)
           VALUES ($1, $2, $3, $4, $5)`,
          [userId, categoryId, month, year, budget.amount],
        );
      }
    }
  }

  async close() {
    await this.pool.end();
  }
}
