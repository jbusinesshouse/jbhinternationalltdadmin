"use client";

import Link from "next/link";
import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { Badge, Busy, Card, EmptyState, ErrorState, KeyValue, Spinner, StatusBadge } from "@/components/ui/primitives";
import { Table, Td, Th, Tr } from "@/components/ui/Table";
import { formatBdt, formatDateTime, shortId, timeAgo } from "@/lib/format";
import { useAdminQuery } from "@/lib/hooks";
import type { SellerSalesResponse } from "@/features/sellers/sales";

type MoneySummaryResponse = {
  sellers: { available: number; awaitingSettlement: number; paidOut: number };
  openWithdrawals: { count: number; amount: number };
  pathaoOwes: { parcels: number; amount: number };
  jbh: { serviceCharge: number; deliveryFeesFromBuyers: number; pathaoCharges: number; deliveredParcels: number };
};

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className={`mt-1 text-xl font-bold tabular-nums ${tone ?? "text-ink"}`}>{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-muted-soft">{sub}</p>}
    </div>
  );
}

/** Platform money totals for courier orders (JBH collects the cash through Pathao). */
export function MoneySummary() {
  const { data, error, isPending, refetch } = useAdminQuery<MoneySummaryResponse>(
    "ledger",
    "/delivery/money-summary",
    undefined,
    { refetchInterval: 60_000 }
  );
  if (isPending) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const deliveryNet = data.jbh.deliveryFeesFromBuyers - data.jbh.pathaoCharges;
  return (
    <div className="mb-4 space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="JBH owes sellers now"
          value={formatBdt(data.sellers.available)}
          sub="Ready to withdraw (seller base price)"
        />
        <Stat
          label="Withdrawals to pay"
          value={formatBdt(data.openWithdrawals.amount)}
          sub={`${data.openWithdrawals.count} open request${data.openWithdrawals.count === 1 ? "" : "s"}`}
          tone={data.openWithdrawals.count > 0 ? "text-red-600" : undefined}
        />
        <Stat
          label="Pathao owes JBH"
          value={formatBdt(data.pathaoOwes.amount)}
          sub={`${data.pathaoOwes.parcels} delivered parcel${data.pathaoOwes.parcels === 1 ? "" : "s"} not paid yet`}
        />
        <Stat
          label="Sellers' sales waiting on Pathao"
          value={formatBdt(data.sellers.awaitingSettlement)}
          sub="Becomes withdrawable when Pathao pays"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Paid out to sellers" value={formatBdt(data.sellers.paidOut)} sub="All time" />
        <Stat
          label="JBH service charge earned"
          value={formatBdt(data.jbh.serviceCharge)}
          sub="From delivered courier orders"
          tone="text-emerald-700"
        />
        <Stat
          label="Delivery fees from buyers"
          value={formatBdt(data.jbh.deliveryFeesFromBuyers)}
          sub={`${data.jbh.deliveredParcels} delivered parcels`}
        />
        <Stat
          label="Pathao charges (delivery + COD)"
          value={formatBdt(data.jbh.pathaoCharges)}
          sub={`Delivery net: ${formatBdt(deliveryNet)}${deliveryNet < 0 ? " (loss)" : ""}`}
          tone={deliveryNet < 0 ? "text-red-600" : undefined}
        />
      </div>
    </div>
  );
}

type LedgerEntry = {
  id: string;
  order_id: string | null;
  entry_type: "sale" | "payout" | "adjustment";
  amount: number | string;
  status: "awaiting_settlement" | "available" | "void";
  items_base_total: number | string | null;
  items_service_charge_total: number | string | null;
  reference: string | null;
  note: string | null;
  created_at: string;
};

type LedgerResponse = {
  balance: { available: number; awaiting_settlement: number; paid_out: number };
  entries: LedgerEntry[];
  total: number;
};

const ENTRY_LABEL: Record<LedgerEntry["entry_type"], string> = {
  sale: "Sale",
  payout: "Paid to seller",
  adjustment: "Adjustment",
};
const STATUS_LABEL: Record<LedgerEntry["status"], [string, "yellow" | "green" | "gray"]> = {
  awaiting_settlement: ["Waiting on Pathao", "yellow"],
  available: ["Counted", "green"],
  void: ["Void", "gray"],
};

/** Every sale and payout behind a seller's balance. */
export function LedgerHistory({ sellerId }: { sellerId: string }) {
  const [offset, setOffset] = useState(0);
  const { data, error, isPending, isPlaceholderData, refetch } = useAdminQuery<LedgerResponse>(
    "ledger",
    `/delivery/ledger/${sellerId}`,
    { limit: 20, offset }
  );
  if (isPending) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data.entries.length) return <EmptyState title="No sales or payouts yet" />;

  return (
    <>
      <Busy active={isPlaceholderData}>
      <Table>
        <thead>
          <tr>
            <Th>When</Th>
            <Th>What</Th>
            <Th>Order / reference</Th>
            <Th className="text-right">Amount</Th>
          </tr>
        </thead>
        <tbody>
          {data.entries.map((e) => {
            const amount = Number(e.amount);
            const [statusLabel, tone] = STATUS_LABEL[e.status] ?? [e.status, "gray"];
            return (
              <Tr key={e.id}>
                <Td className="whitespace-nowrap text-xs text-gray-500">{formatDateTime(e.created_at)}</Td>
                <Td className="text-xs">
                  <p className="font-medium text-gray-900">{ENTRY_LABEL[e.entry_type] ?? e.entry_type}</p>
                  <Badge tone={tone}>{statusLabel}</Badge>
                </Td>
                <Td className="text-xs">
                  {e.order_id && (
                    <Link href={`/orders/${e.order_id}`} className="text-primary hover:underline">
                      Order #{shortId(e.order_id)}
                    </Link>
                  )}
                  {e.entry_type === "sale" && e.items_service_charge_total != null && (
                    <p className="text-gray-500">JBH service charge {formatBdt(e.items_service_charge_total)}</p>
                  )}
                  {e.reference && <p className="text-gray-600">Ref: {e.reference}</p>}
                  {e.note && <p className="text-gray-500">{e.note}</p>}
                </Td>
                <Td
                  className={`text-right font-semibold tabular-nums ${amount < 0 ? "text-red-600" : "text-emerald-700"}`}
                >
                  {amount < 0 ? "−" : "+"}
                  {formatBdt(Math.abs(amount))}
                </Td>
              </Tr>
            );
          })}
        </tbody>
      </Table>
      </Busy>
      <Pagination offset={offset} limit={20} total={data.total} onChange={setOffset} />
    </>
  );
}

export function LedgerHistoryModal({
  sellerId,
  name,
  onClose,
}: {
  sellerId: string;
  name: string;
  onClose: () => void;
}) {
  return (
    <Modal open wide title={`Money history: ${name}`} description="Sales (seller base price) and payouts." onClose={onClose}>
      <div className="-mx-5">
        <LedgerHistory sellerId={sellerId} />
      </div>
    </Modal>
  );
}

type SellerSummary = {
  pickupStores: {
    id: string;
    status: string;
    contact_name: string;
    contact_number: string;
    address: string;
    pathao_store_id: number | null;
    admin_note: string | null;
    last_error: string | null;
    updated_at: string;
  }[];
  balance: { available: number; awaiting_settlement: number; paid_out: number; withdrawable: number };
  payoutMethods: {
    method: "bkash" | "nagad" | "bank";
    account_name: string;
    account_number: string;
    bank_name: string | null;
    branch_name: string | null;
    is_default: boolean;
    usable_from: string;
    on_hold?: boolean;
  }[];
  withdrawals: {
    id: string;
    amount: number;
    method: string;
    status: string;
    reference: string | null;
    reject_reason: string | null;
    requested_at: string;
    paid_at: string | null;
  }[];
  shipments: { byStatus: Record<string, number>; attention: number; total: number };
};

const METHOD_NAME: Record<string, string> = { bkash: "bKash", nagad: "Nagad", bank: "Bank" };

const SALES_PERIODS = [
  ["all", "All time"],
  ["30d", "30 days"],
  ["7d", "7 days"],
] as const;

/** One seller: how much they sold and earned, and what they withdrew. */
function SellerSalesCard({ sellerId }: { sellerId: string }) {
  const [period, setPeriod] = useState<string>("all");
  const { data, error, isPending, isPlaceholderData, refetch } = useAdminQuery<SellerSalesResponse>(
    "seller-sales",
    "/delivery/seller-sales",
    { sellerId, period, limit: 1 }
  );
  const s = data?.sellers[0];
  return (
    <Card
      title="Sales & earnings"
      actions={
        <div className="flex gap-1">
          {SALES_PERIODS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setPeriod(value)}
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${period === value ? "bg-primary text-white" : "text-muted hover:bg-surface-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      {isPending ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : s ? (
        <Busy active={isPlaceholderData}>
          <KeyValue
            items={[
              ["Orders", `${s.orders.total} (${s.orders.completed} done · ${s.orders.active} open · ${s.orders.cancelled} cancelled)`],
              ["Items sold", s.itemsSold],
              ["Earned", <span key="e" className="font-semibold">{formatBdt(s.earned)}</span>],
              ["JBH service charge", formatBdt(s.serviceCharge)],
              ["Withdrawn (all time)", formatBdt(s.money.withdrawn)],
              ["Can withdraw now", <span key="w" className="font-semibold text-emerald-700">{formatBdt(s.money.withdrawable)}</span>],
              ["Requested, not paid", formatBdt(s.money.pendingRequests)],
              ["Waiting on Pathao", formatBdt(s.money.awaitingSettlement)],
            ]}
          />
        </Busy>
      ) : (
        <p className="text-sm text-gray-500">No sales yet.</p>
      )}
    </Card>
  );
}

/** User page: a seller's pickup address, money and parcels in one place. */
export function SellerMoneyCards({ sellerId }: { sellerId: string }) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const { data, error, isPending, refetch } = useAdminQuery<SellerSummary>(
    "ledger",
    `/delivery/sellers/${sellerId}`
  );
  if (isPending) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const store = data.pickupStores[0];
  const open = data.withdrawals.filter((w) => w.status === "requested" || w.status === "processing");

  return (
    <>
      <SellerSalesCard sellerId={sellerId} />
      <Card
        title="Pickup address (Pathao)"
        actions={
          <Link href="/delivery?tab=stores" className="text-xs font-semibold text-primary">
            All stores
          </Link>
        }
      >
        {store ? (
          <div className="space-y-1 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={store.status} />
              {store.status === "active" ? (
                <span className="text-xs text-emerald-700">Buyers can order</span>
              ) : (
                <span className="text-xs text-red-600">Buyers cannot order yet</span>
              )}
            </div>
            <p className="text-gray-700">{store.address}</p>
            <p className="text-xs text-gray-500">
              {store.contact_name} · {store.contact_number}
              {store.pathao_store_id ? ` · Pathao #${store.pathao_store_id}` : ""}
            </p>
            {(store.last_error || store.admin_note) && (
              <p className="text-xs text-red-600">{store.last_error ?? store.admin_note}</p>
            )}
            <p className="text-[11px] text-gray-400">Updated {timeAgo(store.updated_at)}</p>
          </div>
        ) : (
          <p className="text-sm text-red-600">No pickup address yet. Buyers cannot order this seller&apos;s products.</p>
        )}
      </Card>

      <Card
        title="Seller money"
        actions={
          <button type="button" className="text-xs font-semibold text-primary" onClick={() => setHistoryOpen(true)}>
            History
          </button>
        }
      >
        <KeyValue
          items={[
            ["Can withdraw now", <span key="w" className="font-semibold">{formatBdt(data.balance.withdrawable)}</span>],
            ["Available (incl. held)", formatBdt(data.balance.available)],
            ["Waiting on Pathao", formatBdt(data.balance.awaiting_settlement)],
            ["Paid out", formatBdt(data.balance.paid_out)],
          ]}
        />
        {open.length > 0 && (
          <Link
            href="/delivery?tab=withdrawals"
            className="mt-3 block rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            {formatBdt(open[0].amount)} withdrawal waiting since {timeAgo(open[0].requested_at)} →
          </Link>
        )}
        <div className="mt-4 border-t border-gray-100 pt-3">
          <p className="mb-1.5 text-xs font-semibold text-gray-500">Payment methods</p>
          {data.payoutMethods.length ? (
            <ul className="space-y-1 text-xs text-gray-700">
              {data.payoutMethods.map((m) => (
                <li key={m.method}>
                  <span className="font-medium">{METHOD_NAME[m.method] ?? m.method}</span>
                  {m.is_default ? " (default)" : ""}: {m.account_number} · {m.account_name}
                  {m.bank_name ? ` · ${m.bank_name}${m.branch_name ? `, ${m.branch_name}` : ""}` : ""}
                  {m.on_hold && (
                    <span className="text-amber-700"> · on hold until {formatDateTime(m.usable_from)}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-gray-500">None added.</p>
          )}
        </div>
        {data.withdrawals.length > 0 && (
          <div className="mt-4 border-t border-gray-100 pt-3">
            <p className="mb-1.5 text-xs font-semibold text-gray-500">Recent withdrawals</p>
            <ul className="space-y-1.5 text-xs">
              {data.withdrawals.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-2">
                  <span>
                    {formatBdt(w.amount)} · {METHOD_NAME[w.method] ?? w.method}
                    <span className="text-gray-400"> · {timeAgo(w.requested_at)}</span>
                  </span>
                  <StatusBadge status={w.status} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card
        title="Parcels"
        actions={
          <Link href="/delivery?tab=shipments" className="text-xs font-semibold text-primary">
            All parcels
          </Link>
        }
      >
        {data.shipments.total ? (
          <div className="space-y-2 text-sm">
            <p>
              {data.shipments.total} total
              {data.shipments.attention > 0 && (
                <span className="ml-2 text-xs font-medium text-red-600">{data.shipments.attention} need attention</span>
              )}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(data.shipments.byStatus).map(([s, n]) => (
                <Badge key={s} tone="gray">
                  {s.replace(/_/g, " ")}: {n}
                </Badge>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-500">No courier parcels yet.</p>
        )}
      </Card>

      {historyOpen && (
        <LedgerHistoryModal sellerId={sellerId} name="this seller" onClose={() => setHistoryOpen(false)} />
      )}
    </>
  );
}
