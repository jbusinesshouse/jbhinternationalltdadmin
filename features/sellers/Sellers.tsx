"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FilterBar, SearchInput } from "@/components/ui/Filters";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { Busy, Card, EmptyState, ErrorState, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { Table, Td, Th, Tr } from "@/components/ui/Table";
import { Tabs } from "@/components/ui/Tabs";
import { displayName, formatBdt, formatDate, formatNumber } from "@/lib/format";
import { PAGE_SIZE, useAdminQuery, useDebounced } from "@/lib/hooks";
import { PERIODS, type SellerSalesResponse } from "./sales";

const SORTS = [
  { value: "sales", label: "Most earned" },
  { value: "orders", label: "Most orders" },
  { value: "withdrawn", label: "Most withdrawn" },
  { value: "withdrawable", label: "Can withdraw most" },
  { value: "recent", label: "Latest order" },
] as const;

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className={`mt-1 text-xl font-bold tabular-nums ${tone ?? "text-ink"}`}>{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-muted-soft">{sub}</p>}
    </div>
  );
}

export function Sellers() {
  const router = useRouter();
  const [period, setPeriod] = useState<string>("all");
  const [sort, setSort] = useState<string>("sales");
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);
  const search = useDebounced(q);

  const { data, error, isPending, isPlaceholderData, refetch } = useAdminQuery<SellerSalesResponse>(
    "seller-sales",
    "/delivery/seller-sales",
    { period, sort, q: search, limit: PAGE_SIZE, offset }
  );

  const t = data?.totals;
  const periodLabel = PERIODS.find((p) => p.value === period)?.label ?? "";

  return (
    <>
      <PageHeader
        title="Sellers & sales"
        description="What each seller sold, earned, withdrew and can still withdraw. Order and earning numbers follow the period you pick; withdraw numbers are all-time."
      />

      {t && (
        <div className="mb-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label={`Sellers with activity`} value={formatNumber(t.sellers)} sub={periodLabel} />
            <Stat
              label="Orders"
              value={formatNumber(t.orders)}
              sub={`${formatNumber(t.completedOrders)} completed · ${formatNumber(t.itemsSold)} items sold`}
            />
            <Stat
              label="Sellers earned"
              value={formatBdt(t.earned)}
              sub={data.earnedIncludesServiceCharge ? "Completed orders, incl. service charge" : "Completed orders, base price"}
              tone="text-emerald-700"
            />
            <Stat label="JBH service charge" value={formatBdt(t.serviceCharge)} sub="Completed orders" />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Withdrawn (paid out)" value={formatBdt(t.withdrawn)} sub="All time" />
            <Stat label="Can withdraw now" value={formatBdt(t.withdrawable)} sub="Ready, not yet requested" />
            <Stat
              label="Requested, not paid"
              value={formatBdt(t.pendingRequests)}
              sub="Open withdrawal requests"
              tone={t.pendingRequests > 0 ? "text-red-600" : undefined}
            />
            <Stat label="Waiting on Pathao" value={formatBdt(t.awaitingSettlement)} sub="Delivered, Pathao hasn't paid JBH yet" />
          </div>
        </div>
      )}

      <Card bodyClassName="p-0">
        <div className="border-b border-gray-100 px-5 py-3">
          <Tabs
            value={period}
            onChange={(v) => {
              setPeriod(v);
              setOffset(0);
            }}
            items={PERIODS.map((p) => ({ value: p.value, label: p.label }))}
          />
        </div>
        <FilterBar>
          <SearchInput
            value={q}
            onChange={(v) => {
              setQ(v);
              setOffset(0);
            }}
            placeholder="Search seller name, store or phone"
          />
          <Select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setOffset(0);
            }}
            className="w-auto"
            aria-label="Sort by"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </FilterBar>

        <Busy active={isPlaceholderData}>
          {isPending ? (
            <Spinner />
          ) : error ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : !data.sellers.length ? (
            <EmptyState title="No sellers match" description="Try a longer period or clear the search." />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Seller</Th>
                  <Th>Orders</Th>
                  <Th>Items sold</Th>
                  <Th className="text-right">Earned</Th>
                  <Th className="text-right">Service charge</Th>
                  <Th className="text-right">Withdrawn</Th>
                  <Th className="text-right">Can withdraw</Th>
                  <Th className="text-right">Requested</Th>
                  <Th className="text-right">Waiting on Pathao</Th>
                </tr>
              </thead>
              <tbody>
                {data.sellers.map((s) => (
                  <Tr key={s.seller.id} onClick={() => router.push(`/users/${s.seller.id}`)}>
                    <Td>
                      <p className="max-w-52 truncate font-medium text-foreground">{displayName(s.seller)}</p>
                      <p className="text-xs text-muted-soft">{s.seller.phone ?? "—"}</p>
                      <div className="mt-0.5 flex gap-1">
                        {s.seller.store_type && <StatusBadge status={s.seller.store_type} />}
                        {s.seller.status && s.seller.status !== "active" && <StatusBadge status={s.seller.status} />}
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-xs">
                      <p className="text-sm font-semibold tabular-nums text-foreground">{formatNumber(s.orders.total)}</p>
                      <p className="text-muted-soft">
                        {s.orders.completed} done · {s.orders.active} open · {s.orders.cancelled} cancelled
                      </p>
                      {s.lastOrderAt && <p className="text-muted-soft">Last {formatDate(s.lastOrderAt)}</p>}
                    </Td>
                    <Td className="tabular-nums">{formatNumber(s.itemsSold)}</Td>
                    <Td className="text-right font-semibold tabular-nums text-foreground">{formatBdt(s.earned)}</Td>
                    <Td className="text-right tabular-nums">{formatBdt(s.serviceCharge)}</Td>
                    <Td className="text-right tabular-nums">{formatBdt(s.money.withdrawn)}</Td>
                    <Td className="text-right font-semibold tabular-nums text-emerald-700">
                      {formatBdt(s.money.withdrawable)}
                    </Td>
                    <Td className={`text-right tabular-nums ${s.money.pendingRequests > 0 ? "font-semibold text-red-600" : ""}`}>
                      {formatBdt(s.money.pendingRequests)}
                    </Td>
                    <Td className="text-right tabular-nums">{formatBdt(s.money.awaitingSettlement)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Busy>
        {data && <Pagination offset={offset} limit={PAGE_SIZE} total={data.total} onChange={setOffset} />}
      </Card>
      <p className="mt-3 text-xs text-muted-soft">
        &ldquo;Earned&rdquo; counts every completed order. Withdraw numbers come from courier (Pathao) orders, because JBH collects that cash
        and pays the seller.
      </p>
    </>
  );
}
