import { supabaseAdmin } from "./supabaseAdmin.js";

// ---------- tool definitions ----------

const accountIdProp = { type: "string", description: "Account id, from list_accounts" };
const categoryIdProp = { type: "string", description: "Category id, from list_categories" };

const TOOLS = [
  {
    name: "list_accounts",
    description: "List the user's accounts (bank, wallet, cash, crypto, credit card, loan) with current balances.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "create_account",
    description: "Create a new account.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        type: { type: "string", enum: ["bank", "wallet", "cash", "crypto", "credit_card", "loan"] },
        currency: { type: "string", description: "3-letter currency code, defaults to EUR" },
        current_balance: { type: "number", description: "Defaults to 0" },
        institution: { type: "string" },
      },
      required: ["name", "type"],
    },
  },
  {
    name: "update_account",
    description: "Edit an account's name, balance or institution.",
    inputSchema: {
      type: "object",
      properties: {
        id: accountIdProp,
        name: { type: "string" },
        current_balance: { type: "number" },
        institution: { type: ["string", "null"] },
      },
      required: ["id"],
    },
  },
  {
    name: "delete_account",
    description: "Permanently delete an account.",
    inputSchema: { type: "object", properties: { id: accountIdProp }, required: ["id"] },
  },
  {
    name: "list_categories",
    description: "List the user's transaction categories (expense and income).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_transactions",
    description: "List recent transactions, optionally filtered by account, category or date range.",
    inputSchema: {
      type: "object",
      properties: {
        account_id: accountIdProp,
        category_id: categoryIdProp,
        start_date: { type: "string", description: "YYYY-MM-DD, inclusive" },
        end_date: { type: "string", description: "YYYY-MM-DD, inclusive" },
        limit: { type: "number", description: "Defaults to 50, max 200" },
      },
    },
  },
  {
    name: "create_transaction",
    description: "Record a transaction (a payment or income). account_id is optional - leave it out for something not paid from a tracked account yet, and attach it later with update_transaction.",
    inputSchema: {
      type: "object",
      properties: {
        account_id: accountIdProp,
        category_id: categoryIdProp,
        amount: { type: "number", description: "Always positive; use direction for in/out" },
        direction: { type: "string", enum: ["credit", "debit"] },
        description: { type: "string" },
        date: { type: "string", description: "YYYY-MM-DD, defaults to today" },
      },
      required: ["amount", "direction"],
    },
  },
  {
    name: "update_transaction",
    description: "Edit a transaction's amount, category, description or date.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Transaction id, from list_transactions" },
        category_id: categoryIdProp,
        amount: { type: "number" },
        direction: { type: "string", enum: ["credit", "debit"] },
        description: { type: ["string", "null"] },
        date: { type: "string", description: "YYYY-MM-DD" },
      },
      required: ["id"],
    },
  },
  {
    name: "delete_transaction",
    description: "Permanently delete a transaction.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "Transaction id, from list_transactions" } },
      required: ["id"],
    },
  },
  {
    name: "list_bills",
    description: "List recurring bills with due dates and paid status.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "create_bill",
    description: "Create a recurring bill.",
    inputSchema: {
      type: "object",
      properties: {
        account_id: accountIdProp,
        name: { type: "string" },
        amount: { type: "number" },
        frequency: { type: "string", enum: ["weekly", "monthly", "yearly"] },
        due_date: { type: "string", description: "YYYY-MM-DD" },
      },
      required: ["name", "amount", "frequency", "due_date"],
    },
  },
  {
    name: "update_bill",
    description: "Edit a bill's name, amount, due date, or mark it paid/unpaid.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Bill id, from list_bills" },
        name: { type: "string" },
        amount: { type: "number" },
        due_date: { type: "string", description: "YYYY-MM-DD" },
        paid: { type: "boolean" },
      },
      required: ["id"],
    },
  },
  {
    name: "delete_bill",
    description: "Permanently delete a bill.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "Bill id, from list_bills" } },
      required: ["id"],
    },
  },
  {
    name: "list_investments",
    description: "List investment positions (crypto and stock) with quantity, cost and current value.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "create_investment",
    description: "Record an investment position.",
    inputSchema: {
      type: "object",
      properties: {
        account_id: accountIdProp,
        asset_type: { type: "string", enum: ["crypto", "stock"] },
        asset_symbol: { type: "string" },
        quantity: { type: "number" },
        purchase_price: { type: "number" },
        purchase_date: { type: "string", description: "YYYY-MM-DD" },
        current_price: { type: "number", description: "Defaults to purchase_price" },
        currency: { type: "string", enum: ["SEK", "BRL", "EUR", "USD"], description: "Currency of purchase_price/current_price. Defaults to USD." },
        platform: { type: "string", description: "Where it was bought, e.g. Nordnet, Revolut, Coinbase. Free text." },
      },
      required: ["asset_type", "asset_symbol", "quantity", "purchase_price", "purchase_date"],
    },
  },
  {
    name: "update_investment",
    description: "Edit an investment position, such as updating its current price or quantity.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Investment id, from list_investments" },
        quantity: { type: "number" },
        current_price: { type: "number" },
        purchase_price: { type: "number" },
        currency: { type: "string", enum: ["SEK", "BRL", "EUR", "USD"], description: "Currency of purchase_price/current_price" },
        platform: { type: "string", description: "Where it was bought, e.g. Nordnet, Revolut, Coinbase. Empty string clears it." },
      },
      required: ["id"],
    },
  },
  {
    name: "delete_investment",
    description: "Permanently delete an investment position.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "Investment id, from list_investments" } },
      required: ["id"],
    },
  },
  {
    name: "get_financial_summary",
    description:
      "Net worth and invested value/cost/gain (each by currency), and bills due in the next 30 days. A quick overall snapshot.",
    inputSchema: { type: "object", properties: {} },
  },
];

// ---------- tool execution ----------

class ToolError extends Error {}

function num(value: unknown, field: string): number {
  if (typeof value !== "number" || Number.isNaN(value)) throw new ToolError(`${field} must be a number`);
  return value;
}

/** Every user belongs to exactly one household (their own, or one they've joined by sharing). */
export async function householdIdForUser(userId: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin.from("household_members").select("household_id").eq("user_id", userId).maybeSingle();
  if (error || !data) return null;
  return data.household_id;
}

// All reads/writes are scoped to household_id, not user_id: every member of a household sees and
// can change the same accounts/transactions/bills/investments (this is what "sharing" means here).
// user_id is still recorded on insert, but only as who-created-it metadata, not an access filter.
async function callTool(userId: string, householdId: string, name: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case "list_accounts": {
      const { data, error } = await supabaseAdmin
        .from("accounts")
        .select("*")
        .eq("household_id", householdId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    }

    case "create_account": {
      if (typeof args.name !== "string" || !args.name.trim()) throw new ToolError("name is required");
      if (typeof args.type !== "string") throw new ToolError("type is required");
      const { data, error } = await supabaseAdmin
        .from("accounts")
        .insert({
          user_id: userId,
          household_id: householdId,
          name: args.name,
          type: args.type,
          currency: typeof args.currency === "string" ? args.currency : "EUR",
          current_balance: typeof args.current_balance === "number" ? args.current_balance : 0,
          institution: typeof args.institution === "string" ? args.institution : null,
        })
        .select()
        .single();
      if (error) throw new ToolError(error.message);
      return data;
    }

    case "update_account": {
      if (typeof args.id !== "string") throw new ToolError("id is required");
      const patch: Record<string, unknown> = {};
      if (args.name !== undefined) patch.name = args.name;
      if (args.current_balance !== undefined) patch.current_balance = num(args.current_balance, "current_balance");
      if (args.institution !== undefined) patch.institution = args.institution;
      const { data, error } = await supabaseAdmin
        .from("accounts")
        .update(patch)
        .eq("id", args.id)
        .eq("household_id", householdId)
        .select()
        .maybeSingle();
      if (error) throw new ToolError(error.message);
      if (!data) throw new ToolError("account not found");
      return data;
    }

    case "delete_account": {
      if (typeof args.id !== "string") throw new ToolError("id is required");
      const { data, error } = await supabaseAdmin
        .from("accounts")
        .delete()
        .eq("id", args.id)
        .eq("household_id", householdId)
        .select("id");
      if (error) throw new ToolError(error.message);
      if (!data || data.length === 0) throw new ToolError("account not found");
      return { deleted: true, id: args.id };
    }

    case "list_categories": {
      const { data, error } = await supabaseAdmin
        .from("categories")
        .select("*")
        .eq("household_id", householdId)
        .order("name", { ascending: true });
      if (error) throw error;
      return data;
    }

    case "list_transactions": {
      let query = supabaseAdmin.from("transactions").select("*").eq("household_id", householdId);
      if (typeof args.account_id === "string") query = query.eq("account_id", args.account_id);
      if (typeof args.category_id === "string") query = query.eq("category_id", args.category_id);
      if (typeof args.start_date === "string") query = query.gte("date", args.start_date);
      if (typeof args.end_date === "string") query = query.lte("date", args.end_date);
      const limit = typeof args.limit === "number" ? Math.min(args.limit, 200) : 50;
      const { data, error } = await query.order("date", { ascending: false }).limit(limit);
      if (error) throw error;
      return data;
    }

    case "create_transaction": {
      if (args.direction !== "credit" && args.direction !== "debit") {
        throw new ToolError("direction must be credit or debit");
      }
      const amount = num(args.amount, "amount");
      const { data, error } = await supabaseAdmin
        .from("transactions")
        .insert({
          user_id: userId,
          household_id: householdId,
          account_id: typeof args.account_id === "string" ? args.account_id : null,
          category_id: typeof args.category_id === "string" ? args.category_id : null,
          amount,
          direction: args.direction,
          description: typeof args.description === "string" ? args.description : null,
          date: typeof args.date === "string" ? args.date : new Date().toISOString().slice(0, 10),
        })
        .select()
        .single();
      if (error) throw new ToolError(error.message);
      return data;
    }

    case "update_transaction": {
      if (typeof args.id !== "string") throw new ToolError("id is required");
      const patch: Record<string, unknown> = {};
      if (args.category_id !== undefined) patch.category_id = args.category_id;
      if (args.account_id !== undefined) patch.account_id = typeof args.account_id === "string" ? args.account_id : null;
      if (args.amount !== undefined) patch.amount = num(args.amount, "amount");
      if (args.direction !== undefined) {
        if (args.direction !== "credit" && args.direction !== "debit") {
          throw new ToolError("direction must be credit or debit");
        }
        patch.direction = args.direction;
      }
      if (args.description !== undefined) patch.description = args.description;
      if (args.date !== undefined) patch.date = args.date;
      const { data, error } = await supabaseAdmin
        .from("transactions")
        .update(patch)
        .eq("id", args.id)
        .eq("household_id", householdId)
        .select()
        .maybeSingle();
      if (error) throw new ToolError(error.message);
      if (!data) throw new ToolError("transaction not found");
      return data;
    }

    case "delete_transaction": {
      if (typeof args.id !== "string") throw new ToolError("id is required");
      const { data, error } = await supabaseAdmin
        .from("transactions")
        .delete()
        .eq("id", args.id)
        .eq("household_id", householdId)
        .select("id");
      if (error) throw new ToolError(error.message);
      if (!data || data.length === 0) throw new ToolError("transaction not found");
      return { deleted: true, id: args.id };
    }

    case "list_bills": {
      const { data, error } = await supabaseAdmin
        .from("bills")
        .select("*")
        .eq("household_id", householdId)
        .order("due_date", { ascending: true });
      if (error) throw error;
      return data;
    }

    case "create_bill": {
      if (typeof args.name !== "string" || !args.name.trim()) throw new ToolError("name is required");
      if (!["weekly", "monthly", "yearly"].includes(args.frequency as string)) {
        throw new ToolError("frequency must be weekly, monthly or yearly");
      }
      if (typeof args.due_date !== "string") throw new ToolError("due_date is required");
      const amount = num(args.amount, "amount");
      const { data, error } = await supabaseAdmin
        .from("bills")
        .insert({
          user_id: userId,
          household_id: householdId,
          account_id: typeof args.account_id === "string" ? args.account_id : null,
          name: args.name,
          amount,
          frequency: args.frequency,
          due_date: args.due_date,
        })
        .select()
        .single();
      if (error) throw new ToolError(error.message);
      return data;
    }

    case "update_bill": {
      if (typeof args.id !== "string") throw new ToolError("id is required");
      const patch: Record<string, unknown> = {};
      if (args.name !== undefined) patch.name = args.name;
      if (args.amount !== undefined) patch.amount = num(args.amount, "amount");
      if (args.due_date !== undefined) patch.due_date = args.due_date;
      if (args.paid !== undefined) {
        if (typeof args.paid !== "boolean") throw new ToolError("paid must be true or false");
        patch.paid = args.paid;
        patch.paid_date = args.paid ? new Date().toISOString().slice(0, 10) : null;
      }
      const { data, error } = await supabaseAdmin
        .from("bills")
        .update(patch)
        .eq("id", args.id)
        .eq("household_id", householdId)
        .select()
        .maybeSingle();
      if (error) throw new ToolError(error.message);
      if (!data) throw new ToolError("bill not found");
      return data;
    }

    case "delete_bill": {
      if (typeof args.id !== "string") throw new ToolError("id is required");
      const { data, error } = await supabaseAdmin
        .from("bills")
        .delete()
        .eq("id", args.id)
        .eq("household_id", householdId)
        .select("id");
      if (error) throw new ToolError(error.message);
      if (!data || data.length === 0) throw new ToolError("bill not found");
      return { deleted: true, id: args.id };
    }

    case "list_investments": {
      const { data, error } = await supabaseAdmin
        .from("investments")
        .select("*")
        .eq("household_id", householdId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    }

    case "create_investment": {
      if (args.asset_type !== "crypto" && args.asset_type !== "stock") {
        throw new ToolError("asset_type must be crypto or stock");
      }
      if (typeof args.asset_symbol !== "string" || !args.asset_symbol.trim()) {
        throw new ToolError("asset_symbol is required");
      }
      if (typeof args.purchase_date !== "string") throw new ToolError("purchase_date is required");
      const quantity = num(args.quantity, "quantity");
      const purchasePrice = num(args.purchase_price, "purchase_price");
      const currency = args.currency === undefined ? "USD" : investmentCurrency(args.currency);
      const { data, error } = await supabaseAdmin
        .from("investments")
        .insert({
          user_id: userId,
          household_id: householdId,
          account_id: typeof args.account_id === "string" ? args.account_id : null,
          asset_type: args.asset_type,
          asset_symbol: args.asset_symbol,
          quantity,
          purchase_price: purchasePrice,
          purchase_date: args.purchase_date,
          currency,
          current_price: typeof args.current_price === "number" ? args.current_price : purchasePrice,
          platform: typeof args.platform === "string" && args.platform.trim() ? args.platform.trim() : null,
        })
        .select()
        .single();
      if (error) throw new ToolError(error.message);
      return data;
    }

    case "update_investment": {
      if (typeof args.id !== "string") throw new ToolError("id is required");
      const patch: Record<string, unknown> = {};
      if (args.quantity !== undefined) patch.quantity = num(args.quantity, "quantity");
      if (args.purchase_price !== undefined) patch.purchase_price = num(args.purchase_price, "purchase_price");
      if (args.currency !== undefined) patch.currency = investmentCurrency(args.currency);
      if (args.platform !== undefined) {
        if (typeof args.platform !== "string") throw new ToolError("platform must be a string");
        patch.platform = args.platform.trim() || null;
      }
      if (args.current_price !== undefined) {
        patch.current_price = num(args.current_price, "current_price");
        patch.last_price_update = new Date().toISOString();
      }
      const { data, error } = await supabaseAdmin
        .from("investments")
        .update(patch)
        .eq("id", args.id)
        .eq("household_id", householdId)
        .select()
        .maybeSingle();
      if (error) throw new ToolError(error.message);
      if (!data) throw new ToolError("investment not found");
      return data;
    }

    case "delete_investment": {
      if (typeof args.id !== "string") throw new ToolError("id is required");
      const { data, error } = await supabaseAdmin
        .from("investments")
        .delete()
        .eq("id", args.id)
        .eq("household_id", householdId)
        .select("id");
      if (error) throw new ToolError(error.message);
      if (!data || data.length === 0) throw new ToolError("investment not found");
      return { deleted: true, id: args.id };
    }

    case "get_financial_summary":
      return getFinancialSummary(householdId);

    default:
      throw new ToolError(`unknown tool: ${name}`);
  }
}

function investmentCurrency(value: unknown): string {
  if (value !== "SEK" && value !== "BRL" && value !== "EUR" && value !== "USD") {
    throw new ToolError("currency must be one of SEK, BRL, EUR, USD");
  }
  return value;
}

async function getFinancialSummary(householdId: string) {
  const [accountsRes, investmentsRes, billsRes] = await Promise.all([
    supabaseAdmin.from("accounts").select("currency, current_balance").eq("household_id", householdId),
    supabaseAdmin.from("investments").select("quantity, purchase_price, current_price, currency").eq("household_id", householdId),
    supabaseAdmin.from("bills").select("name, amount, due_date, paid").eq("household_id", householdId).eq("paid", false),
  ]);
  if (accountsRes.error) throw accountsRes.error;
  if (investmentsRes.error) throw investmentsRes.error;
  if (billsRes.error) throw billsRes.error;

  const netWorthByCurrency: Record<string, number> = {};
  for (const account of accountsRes.data ?? []) {
    netWorthByCurrency[account.currency] = (netWorthByCurrency[account.currency] ?? 0) + Number(account.current_balance);
  }

  // Per currency, like net worth - investments can now be held in different currencies, so one
  // summed figure would add SEK to USD.
  const investmentsByCurrency: Record<string, { value: number; cost: number; gain: number }> = {};
  for (const investment of investmentsRes.data ?? []) {
    const entry = (investmentsByCurrency[investment.currency] ??= { value: 0, cost: 0, gain: 0 });
    entry.value += investment.quantity * investment.current_price;
    entry.cost += investment.quantity * investment.purchase_price;
    entry.gain = entry.value - entry.cost;
  }

  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const upcomingBills = (billsRes.data ?? [])
    .filter((bill) => bill.due_date <= in30Days)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  return {
    net_worth_by_currency: netWorthByCurrency,
    investments_by_currency: investmentsByCurrency,
    unpaid_bills_total: (billsRes.data ?? []).reduce((sum, bill) => sum + Number(bill.amount), 0),
    bills_due_within_30_days: upcomingBills,
  };
}

// ---------- JSON-RPC 2.0 dispatch ----------

interface RpcMessage {
  id?: string | number | null;
  method?: string;
  params?: { name?: string; arguments?: Record<string, unknown> };
}

/** Returns the JSON-RPC response, or null when no response is due (notifications). */
export async function handleMessage(raw: unknown, userId: string, householdId: string): Promise<unknown | null> {
  const msg = (typeof raw === "object" && raw !== null ? raw : {}) as RpcMessage;
  const id = msg.id ?? null;
  const isNotification = msg.id === undefined;

  try {
    switch (msg.method) {
      case "initialize":
        return rpcResult(id, {
          protocolVersion: "2025-03-26",
          capabilities: { tools: {} },
          serverInfo: { name: "morrow-finance", version: "1.0.0" },
        });

      case "notifications/initialized":
        return null;

      case "ping":
        return rpcResult(id, {});

      case "tools/list":
        return rpcResult(id, { tools: TOOLS });

      case "tools/call": {
        const name = msg.params?.name;
        if (typeof name !== "string") return rpcError(id, -32602, "Missing tool name");
        try {
          const out = await callTool(userId, householdId, name, msg.params?.arguments ?? {});
          return rpcResult(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
        } catch (err) {
          if (err instanceof ToolError) {
            return rpcResult(id, { content: [{ type: "text", text: err.message }], isError: true });
          }
          throw err;
        }
      }

      default:
        if (isNotification) return null;
        return rpcError(id, -32601, `Method not found: ${String(msg.method)}`);
    }
  } catch {
    if (isNotification) return null;
    return rpcError(id, -32603, "Internal error");
  }
}

function rpcResult(id: RpcMessage["id"], result: unknown) {
  return { jsonrpc: "2.0", id, result };
}

function rpcError(id: RpcMessage["id"], code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}
