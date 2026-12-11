"use client";

import { useIsFetching } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { formatNumber } from "@/lib/format";
import { Button } from "./primitives";

export function Pagination({
  offset,
  limit,
  total,
  onChange,
}: {
  offset: number;
  limit: number;
  total: number;
  onChange: (offset: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [clicked, setClicked] = useState<"prev" | "next" | null>(null);
  // A query with no data yet = something new is loading (not a silent refresh).
  const loading = useIsFetching({ predicate: (q) => q.state.data === undefined }) > 0;

  const go = (direction: "prev" | "next", next: number) => {
    setClicked(direction);
    onChange(next);
    // Back to the top of the list (or of the dialog it's in).
    ref.current
      ?.closest('[role="dialog"], section, main')
      ?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  if (total <= limit && offset === 0) {
    return total ? (
      <p className="px-3 py-2.5 text-xs tabular-nums text-muted sm:px-5 sm:py-3">
        {formatNumber(total)} total
      </p>
    ) : null;
  }

  const from = total ? offset + 1 : 0;
  const to = Math.min(offset + limit, total);

  return (
    <div ref={ref} className="flex items-center justify-between border-t border-border/80 bg-surface-muted/40 px-3 py-3 sm:px-5">
      <p className="text-xs tabular-nums text-muted">
        {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)}
      </p>
      <div className="flex gap-1">
        <Button
          variant="secondary"
          size="sm"
          disabled={offset === 0 || loading}
          loading={loading && clicked === "prev"}
          onClick={() => go("prev", Math.max(offset - limit, 0))}
          aria-label="Previous page"
          className="px-2"
        >
          {!(loading && clicked === "prev") && <ChevronLeft className="size-4" />}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={to >= total || loading}
          loading={loading && clicked === "next"}
          onClick={() => go("next", offset + limit)}
          aria-label="Next page"
          className="px-2"
        >
          {!(loading && clicked === "next") && <ChevronRight className="size-4" />}
        </Button>
      </div>
    </div>
  );
}
