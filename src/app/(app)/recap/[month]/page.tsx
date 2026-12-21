import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecapScreen } from "@/features/recap/components/RecapScreen";
import { isMonthKey, monthName } from "@/features/recap/lib/buildRecap";

export async function generateMetadata({ params }: { params: Promise<{ month: string }> }): Promise<Metadata> {
  const { month } = await params;
  return { title: isMonthKey(month) ? `Your ${monthName(month)}` : "Recap" };
}

export default async function RecapPage({ params }: { params: Promise<{ month: string }> }) {
  const { month } = await params;
  if (!isMonthKey(month)) notFound();
  return <RecapScreen month={month} />;
}
