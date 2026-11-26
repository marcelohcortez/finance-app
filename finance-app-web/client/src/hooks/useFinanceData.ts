import type { Dispatch, SetStateAction } from "react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { listAccounts, type AccountRow } from "@/lib/data/accounts";
import { listBills, type BillRow } from "@/lib/data/bills";
import { listCategories, type CategoryRow } from "@/lib/data/categories";
import { getMyHouseholdId } from "@/lib/data/household";
import { listInvestments, type InvestmentRow } from "@/lib/data/investments";
import { listTransactions, type TransactionRow } from "@/lib/data/transactions";

export type FinanceData = {
  loading: boolean;
  error: string | null;
  householdId: string | null;
  accounts: AccountRow[];
  bills: BillRow[];
  transactions: TransactionRow[];
  investments: InvestmentRow[];
  categories: CategoryRow[];
  refetch: () => Promise<void>;
  setAccounts: Dispatch<SetStateAction<AccountRow[]>>;
  setBills: Dispatch<SetStateAction<BillRow[]>>;
  setTransactions: Dispatch<SetStateAction<TransactionRow[]>>;
  setInvestments: Dispatch<SetStateAction<InvestmentRow[]>>;
};

// Loads everything the dashboard needs in one pass on mount. There's no live sync yet (that
// lands with the bank-connections work) - this is a one-shot fetch, refreshed via refetch()
// after a mutation or with a manual pull.
export function useFinanceData(): FinanceData {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [householdId, setHouseholdId] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [bills, setBills] = useState<BillRow[]>([]);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [investments, setInvestments] = useState<InvestmentRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);

  const refetch = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [hid, accountRows, billRows, transactionRows, investmentRows, categoryRows] = await Promise.all([
        getMyHouseholdId(),
        listAccounts(),
        listBills(),
        // All transactions, not just the latest page: the Overview and Transactions view need every
        // month that has bank data, not only the most recent 100 rows.
        listTransactions(5000),
        listInvestments(),
        listCategories(),
      ]);
      setHouseholdId(hid);
      setAccounts(accountRows);
      setBills(billRows);
      setTransactions(transactionRows);
      setInvestments(investmentRows);
      setCategories(categoryRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load your data");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return {
    loading,
    error,
    householdId,
    accounts,
    bills,
    transactions,
    investments,
    categories,
    refetch,
    setAccounts,
    setBills,
    setTransactions,
    setInvestments,
  };
}
