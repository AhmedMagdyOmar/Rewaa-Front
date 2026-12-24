import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

export type WalletDirectionFilter = "all" | "credit" | "debit";

interface StudentWalletFilterBarProps {
  currentFilter: WalletDirectionFilter;
  onFilterChange: (filter: WalletDirectionFilter) => void;
  /** Null when they are not known for the whole ledger. */
  counts: Record<WalletDirectionFilter, number> | null;
}

const ACTIVE: Record<WalletDirectionFilter, string> = {
  all: "bg-primary text-white",
  credit: "bg-emerald-600 text-white",
  debit: "bg-rose-600 text-white",
};

/** Money in / money out switch over the desktop ledger (phones use the chip row). */
export function StudentWalletFilterBar({
  currentFilter,
  onFilterChange,
  counts,
}: StudentWalletFilterBarProps) {
  const t = useTranslations("studentDashboard.wallet.mobile.filters");

  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-xl bg-muted p-1">
      {(["all", "credit", "debit"] as const).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={currentFilter === key}
          onClick={() => onFilterChange(key)}
          className={cn(
            "flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors",
            currentFilter === key
              ? cn(ACTIVE[key], "shadow-xs")
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t(key)}
          {counts && <span className="tabular-nums opacity-75">{counts[key]}</span>}
        </button>
      ))}
    </div>
  );
}
