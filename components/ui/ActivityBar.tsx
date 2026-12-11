"use client";

import { useIsFetching, useIsMutating } from "@tanstack/react-query";

/**
 * Thin bar at the very top while something is saving, loading for the first
 * time or refreshing after a change. Silent background polling is ignored.
 */
export function ActivityBar() {
  const fetching = useIsFetching({
    predicate: (q) => q.state.data === undefined || q.state.isInvalidated,
  });
  const mutating = useIsMutating();
  if (!fetching && !mutating) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] overflow-hidden bg-primary/20" role="progressbar" aria-label="Working">
      <div className="activity-bar h-full w-1/3 bg-primary" />
    </div>
  );
}
