import { useState, useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp, ArrowUpDown, Pencil, Trash2, Search } from "lucide-react";
import { Button } from "@shared/components/Button";

export interface DataTableColumn<T> {
  key: string;
  title: string;
  sortable?: boolean;
  render?: (item: T) => ReactNode;
  sortValue?: (item: T) => string | number | boolean | null | undefined;
}

export interface DataTableFilterConfig {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

interface DataTableProps<T extends { id: string }> {
  data: T[];
  columns: DataTableColumn<T>[];
  filterConfigs?: DataTableFilterConfig[];
  searchFields?: (keyof T)[];
  onEdit?: (item: T) => void;
  onDelete?: (item: T) => void;
  emptyState?: ReactNode;
  defaultPageSize?: number;
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  filterConfigs = [],
  searchFields = [],
  onEdit,
  onDelete,
  emptyState,
  defaultPageSize = 50,
}: DataTableProps<T>) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>({});
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" | null }>({
    key: "",
    direction: null,
  });

  const handleSort = (key: string) => {
    setCurrentPage(1);
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return { key: "", direction: null };
    });
  };

  const filteredAndSorted = useMemo(() => {
    let result = [...data];

    if (search.trim() !== "") {
      const q = search.trim().toLowerCase();
      result = result.filter((row) => {
        const keys = searchFields.length > 0 ? searchFields : (Object.keys(row) as (keyof T)[]);
        return keys.some((k) => {
          const val = row[k];
          return val !== null && val !== undefined && String(val).toLowerCase().includes(q);
        });
      });
    }

    for (const [filterKey, filterVal] of Object.entries(activeFilters)) {
      if (!filterVal) continue;
      result = result.filter((row) => {
        const raw = (row as Record<string, unknown>)[filterKey];
        return String(raw) === filterVal;
      });
    }

    if (sortConfig.key && sortConfig.direction) {
      const col = columns.find((c) => c.key === sortConfig.key);
      result.sort((a, b) => {
        const va = col?.sortValue ? col.sortValue(a) : ((a as Record<string, unknown>)[sortConfig.key] as string | number | boolean | null | undefined);
        const vb = col?.sortValue ? col.sortValue(b) : ((b as Record<string, unknown>)[sortConfig.key] as string | number | boolean | null | undefined);
        const sa = va === null || va === undefined ? "" : String(va).toLowerCase();
        const sb = vb === null || vb === undefined ? "" : String(vb).toLowerCase();
        if (sa < sb) return sortConfig.direction === "asc" ? -1 : 1;
        if (sa > sb) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [data, search, searchFields, activeFilters, sortConfig, columns]);

  const totalItems = filteredAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, safePage, pageSize]);

  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className="space-y-3">
      {/* Barre de filtres au-dessus du tableau */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border-default bg-bg-elevated dark:bg-dark-elevated p-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder={t("common.searchPlaceholder", "Rechercher...")}
            className="w-full rounded-lg pl-9 pr-3 py-1.5 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-500 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-brand-500"
          />
        </div>

        {filterConfigs.map((fc) => (
          <select
            key={fc.key}
            value={activeFilters[fc.key] || ""}
            onChange={(e) => {
              setActiveFilters((prev) => ({ ...prev, [fc.key]: e.target.value }));
              setCurrentPage(1);
            }}
            className="rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-500 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
          >
            <option value="">{fc.label} ({t("common.all", "Tous")})</option>
            {fc.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ))}

        {(search || Object.values(activeFilters).some(Boolean)) && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSearch("");
              setActiveFilters({});
              setCurrentPage(1);
            }}
          >
            {t("common.resetFilters", "Réinitialiser")}
          </Button>
        )}
      </div>

      {/* Tableau */}
      <div className="rounded-xl border border-border-default bg-bg-elevated dark:bg-dark-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-bg-subtle dark:bg-dark-subtle border-b border-border-default">
              <tr>
                {columns.map((col) => {
                  const isSortable = col.sortable !== false;
                  const isSorted = sortConfig.key === col.key;
                  return (
                    <th key={col.key} className="px-4 py-3 text-left font-medium text-text-muted select-none">
                      {isSortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className="inline-flex items-center gap-1.5 hover:text-text-primary transition-colors"
                        >
                          <span>{col.title}</span>
                          {isSorted && sortConfig.direction === "asc" ? (
                            <ChevronUp className="h-3.5 w-3.5 text-brand-500" />
                          ) : isSorted && sortConfig.direction === "desc" ? (
                            <ChevronDown className="h-3.5 w-3.5 text-brand-500" />
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
                          )}
                        </button>
                      ) : (
                        col.title
                      )}
                    </th>
                  );
                })}
                {(onEdit || onDelete) && (
                  <th className="px-4 py-3 text-right font-medium text-text-muted">
                    {t("common.actions", "Actions")}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default dark:divide-dark-border">
              {paginatedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + (onEdit || onDelete ? 1 : 0)}
                    className="px-4 py-8 text-center text-text-muted"
                  >
                    {t("common.noResults", "Aucun résultat correspondant aux filtres.")}
                  </td>
                </tr>
              ) : (
                paginatedData.map((row) => (
                  <tr key={row.id} className="hover:bg-bg-subtle/50 dark:hover:bg-dark-subtle/50">
                    {columns.map((col) => (
                      <td key={col.key} className="px-4 py-3 text-text-primary">
                        {col.render
                          ? col.render(row)
                          : String((row as Record<string, unknown>)[col.key] ?? "-")}
                      </td>
                    ))}
                    {(onEdit || onDelete) && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {onEdit && (
                            <button
                              type="button"
                              onClick={() => onEdit(row)}
                              title={t("common.edit", "Modifier")}
                              className="rounded-lg p-1.5 text-slate-500 hover:text-brand-500 hover:bg-brand-500/10 transition-colors"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          {onDelete && (
                            <button
                              type="button"
                              onClick={() => onDelete(row)}
                              title={t("common.delete", "Supprimer")}
                              className="rounded-lg p-1.5 text-slate-500 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Barre de pagination (50 par défaut + choix 20/50/100/200) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default bg-bg-subtle/50 dark:bg-dark-subtle/50 px-4 py-2.5 text-xs text-text-muted">
          <div className="flex items-center gap-2">
            <span>{t("common.rowsPerPage", "Lignes par page :")}</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="rounded-md px-2 py-1 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-500 text-slate-900 dark:text-slate-100"
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={200}>200</option>
            </select>
            <span>
              {totalItems === 0
                ? "0"
                : `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, totalItems)} / ${totalItems}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              {t("common.previous", "Précédent")}
            </Button>
            <span>
              {safePage} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              {t("common.next", "Suivant")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}