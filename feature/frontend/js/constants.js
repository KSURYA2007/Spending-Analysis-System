/**
 * SpendWise — Constants & Demo Dataset Generator
 * Classic IIFE module attached to window.SW.constants
 */
(function (root) {
  'use strict';

  var SW = (root.SW = root.SW || {});

  var STORAGE_KEY = 'spendwise_data_v1';
  var BACKUP_KEY = 'spendwise_user_backup_v1';
  var DATA_VERSION = 1;

  var EXPENSE_CATEGORIES = [
    { id: 'food', label: 'Food & Dining', color: '#10b981', icon: 'utensils', isEssential: true },
    { id: 'travel', label: 'Travel & Transit', color: '#38bdf8', icon: 'car', isEssential: true },
    { id: 'shopping', label: 'Shopping', color: '#f59e0b', icon: 'shoppingBag', isEssential: false },
    { id: 'education', label: 'Education', color: '#8b5cf6', icon: 'book', isEssential: true },
    { id: 'entertainment', label: 'Entertainment', color: '#f43f5e', icon: 'film', isEssential: false },
    { id: 'bills', label: 'Bills & Subscriptions', color: '#06b6d4', icon: 'repeat', isEssential: true },
    { id: 'health', label: 'Health & Wellness', color: '#34d399', icon: 'heart', isEssential: true },
    { id: 'other', label: 'Other', color: '#94a3b8', icon: 'tag', isEssential: false }
  ];

  var INCOME_CATEGORIES = [
    { id: 'allowance', label: 'Allowance', color: '#10b981', icon: 'wallet' },
    { id: 'salary', label: 'Salary', color: '#34d399', icon: 'briefcase' },
    { id: 'freelance', label: 'Freelance', color: '#38bdf8', icon: 'sparkles' },
    { id: 'investment', label: 'Investment', color: '#a78bfa', icon: 'trendingUp' },
    { id: 'refund', label: 'Refund', color: '#2dd4bf', icon: 'refresh' },
    { id: 'other', label: 'Other Income', color: '#94a3b8', icon: 'plus' }
  ];

  var EXPENSE_CATEGORY_MAP = {};
  var INCOME_CATEGORY_MAP = {};
  var CATEGORY_MAP = {};

  var i;
  for (i = 0; i < INCOME_CATEGORIES.length; i++) {
    INCOME_CATEGORY_MAP[INCOME_CATEGORIES[i].id] = INCOME_CATEGORIES[i];
    CATEGORY_MAP[INCOME_CATEGORIES[i].id] = INCOME_CATEGORIES[i];
  }
  for (i = 0; i < EXPENSE_CATEGORIES.length; i++) {
    EXPENSE_CATEGORY_MAP[EXPENSE_CATEGORIES[i].id] = EXPENSE_CATEGORIES[i];
    CATEGORY_MAP[EXPENSE_CATEGORIES[i].id] = EXPENSE_CATEGORIES[i];
  }

  var RISK_LEVELS = {
    critical: { id: 'critical', label: 'Critical', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.14)', rank: 4 },
    high: { id: 'high', label: 'High', color: '#f97316', bg: 'rgba(249, 115, 22, 0.14)', rank: 3 },
    medium: { id: 'medium', label: 'Medium', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)', rank: 2 },
    low: { id: 'low', label: 'Low', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)', rank: 1 },
    info: { id: 'info', label: 'Info', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', rank: 0 }
  };

  var DEFAULT_BUDGETS = {
    total: 10000,
    categories: {
      food: 2500,
      travel: 1200,
      shopping: 1500,
      education: 1500,
      entertainment: 800,
      bills: 1200,
      health: 700,
      other: 600
    }
  };

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatMonthKey(year, month1Based) {
    return year + '-' + pad2(month1Based);
  }

  function parseMonthKey(mk) {
    var parts = String(mk || '').split('-');
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    if (!isFinite(y) || !isFinite(m) || m < 1 || m > 12) {
      var now = new Date();
      return { year: now.getFullYear(), month: now.getMonth() + 1 };
    }
    return { year: y, month: m };
  }

  function shiftMonthKey(mk, offset) {
    var p = parseMonthKey(mk);
    var d = new Date(p.year, p.month - 1 + offset, 1);
    return formatMonthKey(d.getFullYear(), d.getMonth() + 1);
  }

  function monthDays(mk) {
    var p = parseMonthKey(mk);
    return new Date(p.year, p.month, 0).getDate();
  }

  function dateInMonth(mk, day) {
    var dim = monthDays(mk);
    var clamped = Math.max(1, Math.min(dim, Math.round(day)));
    return mk + '-' + pad2(clamped);
  }

  function scaleDay(ratio, maxDay) {
    if (maxDay <= 1) return 1;
    var r = Math.max(0, Math.min(1, ratio));
    return Math.max(1, Math.min(maxDay, Math.round(1 + r * (maxDay - 1))));
  }

  /**
   * Realistic 3-month college student dataset inspired by prd.md:
   * - Current month income: ₹12,000 (allowance ₹10,000 + freelance ₹2,000)
   * - Current month budget: ₹10,000
   * - Current month expenses: ₹9,170 (91.7% budget used -> high overspending risk!)
   * - Balance: ₹2,830 (projects exhaustion ~9 days -> Balance Exhaustion Prediction fires!)
   * - 5 recurring subscriptions across all 3 months (total ₹1,187/mo -> Subscription Leak fires!)
   * - Wireless headphones impulse purchase ₹2,650 (Impulse Purchase Risk fires!)
   * - Food & Shopping spike vs prior 2 months (Unusual Expense & Spending Pattern fire!)
   */
  function createDemoData(referenceMonthKey) {
    var now = new Date();
    var currentMk = formatMonthKey(now.getFullYear(), now.getMonth() + 1);
    var m0 = referenceMonthKey && /^\d{4}-\d{2}$/.test(referenceMonthKey) ? referenceMonthKey : currentMk;
    var m1 = shiftMonthKey(m0, -1);
    var m2 = shiftMonthKey(m0, -2);

    var m0Dim = monthDays(m0);
    var maxDay0 = m0 === currentMk ? Math.max(1, Math.min(m0Dim, now.getDate())) : Math.min(28, m0Dim);
    var maxDay1 = Math.min(28, monthDays(m1));
    var maxDay2 = Math.min(28, monthDays(m2));

    var txs = [];
    var seq = 1;
    function pushTx(mk, day, type, amount, category, title, note, recurring) {
      txs.push({
        id: 'demo-' + (seq++),
        type: type,
        amount: amount,
        category: category,
        title: title,
        date: dateInMonth(mk, day),
        note: note || '',
        recurring: Boolean(recurring)
      });
    }

    // ---- Month m-2 (2 months ago): Baseline healthy spending (Income ₹11,000 | Expenses ₹5,056) ----
    pushTx(m2, 1, 'income', 10000, 'allowance', 'Monthly Family Allowance', 'Regular college allowance', true);
    pushTx(m2, 14, 'income', 1000, 'freelance', 'Poster Design Mini-Gig', 'Club event banner design', false);

    pushTx(m2, 2, 'expense', 59, 'bills', 'Spotify Student Plan', 'Music streaming subscription', true);
    pushTx(m2, 3, 'expense', 299, 'bills', 'Mobile Recharge (Jio 5G)', '28-day prepaid data plan', true);
    pushTx(m2, 4, 'expense', 500, 'bills', 'Campus Gym Membership', 'Monthly student gym pass', true);
    pushTx(m2, 5, 'expense', 199, 'bills', 'Netflix Basic Plan', 'Video streaming subscription', true);
    pushTx(m2, 7, 'expense', 130, 'bills', 'Google One 100GB Cloud', 'Cloud backup storage', true);

    pushTx(m2, 2, 'expense', 900, 'food', 'Hostel Mess Lunch Pass', 'Weekday lunch plan', false);
    pushTx(m2, 8, 'expense', 180, 'food', 'College Canteen Meal', 'Quick lunch between lectures', false);
    pushTx(m2, 16, 'expense', 290, 'food', 'Pizza Night Split', 'Group dinner with roommates', false);
    pushTx(m2, 22, 'expense', 120, 'food', 'Juice & Snacks', 'Evening campus café', false);

    pushTx(m2, 10, 'expense', 550, 'shopping', 'Hostel Essentials', 'Desk organizer and toiletries', false);
    pushTx(m2, 6, 'expense', 300, 'travel', 'Metro Card Top-up', 'Daily campus commute', false);
    pushTx(m2, 19, 'expense', 380, 'travel', 'Weekend Train Ticket', 'Trip home', false);
    pushTx(m2, 11, 'expense', 450, 'education', 'Algorithm Reference Book', 'Semester coursework', false);
    pushTx(m2, 15, 'expense', 240, 'entertainment', 'Cinema Ticket (Matinee)', 'Weekend outing', false);
    pushTx(m2, 24, 'expense', 149, 'entertainment', 'Mobile Gaming Pass', 'Monthly pass', false);
    pushTx(m2, 20, 'expense', 150, 'health', 'Pharmacy Supplies', 'First-aid and vitamins', false);
    pushTx(m2, 26, 'expense', 160, 'other', 'Photocopies & Misc', 'Assignment prints', false);

    // ---- Month m-1 (Previous month): Baseline spending (Income ₹10,500 | Expenses ₹5,630) ----
    pushTx(m1, 1, 'income', 10000, 'allowance', 'Monthly Family Allowance', 'Regular college allowance', true);
    pushTx(m1, 17, 'income', 500, 'refund', 'Course Book Refund', 'Returned duplicate edition', false);

    pushTx(m1, 2, 'expense', 59, 'bills', 'Spotify Student Plan', 'Music streaming subscription', true);
    pushTx(m1, 3, 'expense', 299, 'bills', 'Mobile Recharge (Jio 5G)', '28-day prepaid data plan', true);
    pushTx(m1, 4, 'expense', 500, 'bills', 'Campus Gym Membership', 'Monthly student gym pass', true);
    pushTx(m1, 5, 'expense', 199, 'bills', 'Netflix Basic Plan', 'Video streaming subscription', true);
    pushTx(m1, 7, 'expense', 130, 'bills', 'Google One 100GB Cloud', 'Cloud backup storage', true);

    pushTx(m1, 2, 'expense', 900, 'food', 'Hostel Mess Lunch Pass', 'Weekday lunch plan', false);
    pushTx(m1, 9, 'expense', 210, 'food', 'Canteen Combo Meal', 'Lunch with lab team', false);
    pushTx(m1, 15, 'expense', 140, 'food', 'Chai & Snacks', 'Study break', false);
    pushTx(m1, 23, 'expense', 280, 'food', 'Weekend Dinner', 'South Indian diner', false);

    pushTx(m1, 12, 'expense', 499, 'shopping', 'Cotton T-Shirt', 'Casual wear', false);
    pushTx(m1, 18, 'expense', 180, 'shopping', 'Notebooks & Pens', 'Stationery refill', false);
    pushTx(m1, 6, 'expense', 300, 'travel', 'Metro Card Top-up', 'Daily campus commute', false);
    pushTx(m1, 21, 'expense', 220, 'travel', 'Local Bus Pass', 'City shuttle rides', false);
    pushTx(m1, 10, 'expense', 499, 'education', 'Online JS Course Fee', 'Self-paced workshop', false);
    pushTx(m1, 13, 'expense', 600, 'education', 'Lab Kit Components', 'Microcontroller project parts', false);
    pushTx(m1, 19, 'expense', 220, 'entertainment', 'Cinema Ticket', 'Weekend release', false);
    pushTx(m1, 25, 'expense', 215, 'health', 'Clinic Checkup & Meds', 'Seasonal cold', false);
    pushTx(m1, 27, 'expense', 180, 'other', 'Laundry & Ironing', 'Hostel laundry service', false);

    // ---- Month m0 (Current demo month): High-risk scenario (Income ₹12,000 | Expenses ₹9,170 | Balance ₹2,830) ----
    pushTx(m0, scaleDay(0.0, maxDay0), 'income', 10000, 'allowance', 'Monthly Family Allowance', 'Primary monthly student income', true);
    pushTx(m0, scaleDay(0.32, maxDay0), 'income', 2000, 'freelance', 'Freelance UI Design Gig', 'Landing page mockup for startup', false);

    // Recurring bills & subscriptions = ₹1,187 (98.9% of ₹1,200 cap, 5 active recurring items!)
    pushTx(m0, scaleDay(0.04, maxDay0), 'expense', 59, 'bills', 'Spotify Student Plan', 'Monthly music streaming', true);
    pushTx(m0, scaleDay(0.08, maxDay0), 'expense', 299, 'bills', 'Mobile Recharge (Jio 5G)', '28-day unlimited 5G plan', true);
    pushTx(m0, scaleDay(0.11, maxDay0), 'expense', 500, 'bills', 'Campus Gym Membership', 'Rarely visited this month', true);
    pushTx(m0, scaleDay(0.15, maxDay0), 'expense', 199, 'bills', 'Netflix Basic Plan', 'Auto-debited video subscription', true);
    pushTx(m0, scaleDay(0.22, maxDay0), 'expense', 130, 'bills', 'Google One 100GB Cloud', 'Cloud backup storage', true);

    // Food spike = ₹2,620 (104.8% of ₹2,500 cap, +73% vs prior 2-mo avg ₹1,510!)
    pushTx(m0, scaleDay(0.06, maxDay0), 'expense', 900, 'food', 'Hostel Mess Lunch Pass', 'Weekday lunch plan', false);
    pushTx(m0, scaleDay(0.18, maxDay0), 'expense', 140, 'food', 'Campus Café Cold Coffee', 'Between afternoon lectures', false);
    pushTx(m0, scaleDay(0.27, maxDay0), 'expense', 320, 'food', 'Swiggy Late-Night Biryani', 'Exam prep dinner delivery', false);
    pushTx(m0, scaleDay(0.38, maxDay0), 'expense', 95, 'food', 'Chai & Samosa Snacks', 'Evening study break', false);
    pushTx(m0, scaleDay(0.49, maxDay0), 'expense', 410, 'food', 'Zomato Pizza Night', 'Weekend craving order', false);
    pushTx(m0, scaleDay(0.60, maxDay0), 'expense', 180, 'food', 'Bakery & Cold Shake', 'Quick dessert stop', false);
    pushTx(m0, scaleDay(0.71, maxDay0), 'expense', 265, 'food', 'Burger & Fries Combo', 'Mall food court', false);
    pushTx(m0, scaleDay(0.83, maxDay0), 'expense', 150, 'food', 'Momos & Cold Drink', 'Street food hangout', false);
    pushTx(m0, scaleDay(0.93, maxDay0), 'expense', 160, 'food', 'Evening Sandwich & Juice', 'Post-lab snack', false);

    // Shopping spike + big impulse buy = ₹2,849 (189.9% of ₹1,500 cap, +365% vs prior avg ₹615!)
    pushTx(m0, scaleDay(0.42, maxDay0), 'expense', 199, 'shopping', 'USB-C Braided Cable', 'Replacement charger cable', false);
    pushTx(m0, scaleDay(0.68, maxDay0), 'expense', 2650, 'shopping', 'Wireless Headphones (Impulse)', 'Flash sale purchase — blew shopping budget', false);

    // Entertainment = ₹939 (117.4% of ₹800 cap, frequent small discretionary buys!)
    pushTx(m0, scaleDay(0.25, maxDay0), 'expense', 260, 'entertainment', 'Evening Movie Ticket', 'IMAX weekend show', false);
    pushTx(m0, scaleDay(0.45, maxDay0), 'expense', 249, 'entertainment', 'Steam Indie Game', 'Weekend sale download', false);
    pushTx(m0, scaleDay(0.77, maxDay0), 'expense', 280, 'entertainment', 'Bowling Hangout Share', 'Saturday night with friends', false);
    pushTx(m0, scaleDay(0.90, maxDay0), 'expense', 150, 'entertainment', 'Live Concert Stream', 'Online music pass', false);

    // Travel = ₹660 (55% of ₹1,200)
    pushTx(m0, scaleDay(0.14, maxDay0), 'expense', 300, 'travel', 'Metro Card Top-up', 'Daily campus commute', false);
    pushTx(m0, scaleDay(0.55, maxDay0), 'expense', 140, 'travel', 'Auto to Station', 'Evening ride', false);
    pushTx(m0, scaleDay(0.86, maxDay0), 'expense', 220, 'travel', 'Late Cab Ride Home', 'Surge pricing after outing', false);

    // Education = ₹550 (36.7% of ₹1,500)
    pushTx(m0, scaleDay(0.30, maxDay0), 'expense', 420, 'education', 'Data Structures Textbook', 'Used semester textbook', false);
    pushTx(m0, scaleDay(0.64, maxDay0), 'expense', 130, 'education', 'Lab Printing & Binding', 'Project submission report', false);

    // Health = ₹185 (26.4% of ₹700)
    pushTx(m0, scaleDay(0.52, maxDay0), 'expense', 185, 'health', 'Pharmacy Vitamins', 'Immunity & cold meds', false);

    // Other = ₹180 (30% of ₹600)
    pushTx(m0, scaleDay(0.79, maxDay0), 'expense', 180, 'other', 'Birthday Gift Split', 'Hostel friend celebration', false);

    // Sort newest first
    txs.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return a.id < b.id ? 1 : -1;
    });

    // Unused variable guard kept clean
    void maxDay1;
    void maxDay2;

    return {
      version: DATA_VERSION,
      mode: 'demo',
      currency: 'INR',
      budgets: {
        total: DEFAULT_BUDGETS.total,
        categories: Object.assign({}, DEFAULT_BUDGETS.categories)
      },
      transactions: txs,
      dismissedAlertIds: []
    };
  }

  SW.constants = {
    STORAGE_KEY: STORAGE_KEY,
    BACKUP_KEY: BACKUP_KEY,
    DATA_VERSION: DATA_VERSION,
    EXPENSE_CATEGORIES: EXPENSE_CATEGORIES,
    INCOME_CATEGORIES: INCOME_CATEGORIES,
    EXPENSE_CATEGORY_MAP: EXPENSE_CATEGORY_MAP,
    INCOME_CATEGORY_MAP: INCOME_CATEGORY_MAP,
    CATEGORY_MAP: CATEGORY_MAP,
    RISK_LEVELS: RISK_LEVELS,
    DEFAULT_BUDGETS: DEFAULT_BUDGETS,
    createDemoData: createDemoData
  };
})(typeof window !== 'undefined' ? window : globalThis);
