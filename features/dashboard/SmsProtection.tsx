"use client";

import { Button, Card, EmptyState } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatBdt, formatNumber, timeAgo } from "@/lib/format";
import { useAdminMutation, useAdminQuery } from "@/lib/hooks";
import type { Overview } from "@/lib/types";

type SmsBlocks = {
  blocks: {
    ip: string;
    blocked_until: string;
    reason: string;
    strikes: number;
    created_at: string;
  }[];
  volume: { lastHour: number; last24h: number };
};

/**
 * SMS codes (signup, guest checkout, phone change): volume, balance and the
 * IPs the abuse guard blocked. Blocks lift by themselves; "Unblock" ends one early.
 */
export function SmsProtection({ sms }: { sms: Overview["sms"] }) {
  const { data } = useAdminQuery<SmsBlocks>("sms-blocks", "/sms-blocks", undefined, {
    refetchInterval: 60_000,
  });
  const unblock = useAdminMutation(
    (ip: string) => api("/sms-blocks/unblock", { method: "POST", body: { ip } }),
    { invalidate: ["sms-blocks"], success: "IP unblocked" }
  );

  if (!sms?.configured) return null;
  // Rendered timestamps come from the server, so "active" is judged against the
  // balance check time (refreshed with the overview) rather than the clock.
  const now = new Date(sms.checkedAt).getTime();
  const blocks = data?.blocks ?? [];

  return (
    <Card
      className="mt-5 sm:mt-6"
      title="SMS protection"
      description="Codes sent and IPs blocked for bulk requests (blocks lift by themselves)."
    >
      <dl className="grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-muted">Last hour</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {data ? formatNumber(data.volume.lastHour) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Last 24 h</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {data ? formatNumber(data.volume.last24h) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Balance</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {sms.balance === null ? "—" : formatBdt(sms.balance)}
          </dd>
        </div>
      </dl>

      <div className="mt-4">
        {blocks.length ? (
          <ul className="divide-y divide-border">
            {blocks.map((b) => {
              const active = new Date(b.blocked_until).getTime() > now;
              return (
                <li key={b.ip} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-foreground">{b.ip}</p>
                    <p className="text-xs text-muted">
                      {b.reason}
                      {b.strikes > 1 ? ` · repeat (${b.strikes}×)` : ""} ·{" "}
                      {active ? `until ${new Date(b.blocked_until).toLocaleString()}` : `ended ${timeAgo(b.blocked_until)}`}
                    </p>
                  </div>
                  {active && (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={unblock.isPending && unblock.variables === b.ip}
                      onClick={() => unblock.mutate(b.ip)}
                    >
                      Unblock
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            title="No blocked IPs"
            description="Nobody has tried to bulk-request SMS codes in the last 24 hours."
          />
        )}
      </div>
    </Card>
  );
}
