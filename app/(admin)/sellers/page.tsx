import type { Metadata } from "next";
import { Suspense } from "react";
import { Sellers } from "@/features/sellers/Sellers";

export const metadata: Metadata = { title: "Sellers & sales" };

export default function SellersPage() {
  return (
    <Suspense>
      <Sellers />
    </Suspense>
  );
}
