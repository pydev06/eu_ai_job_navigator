"use client";

import { Briefcase, CheckCircle, Shield } from "lucide-react";
import type { JobStats } from "@/lib/api";

interface StatsCardsProps {
  stats: JobStats | null;
  loading: boolean;
}

export function StatsCards({ stats, loading }: StatsCardsProps) {
  const cards = [
    {
      label: "Total Jobs",
      value: stats?.total ?? 0,
      icon: Briefcase,
      color: "text-primary",
      bgColor: "bg-blue-50 dark:bg-blue-950/30",
    },
    {
      label: "Analyzed",
      value: stats?.analyzed ?? 0,
      icon: CheckCircle,
      color: "text-success",
      bgColor: "bg-green-50 dark:bg-green-950/30",
    },
    {
      label: "Visa Sponsored",
      value: stats?.visa_sponsored ?? 0,
      icon: Shield,
      color: "text-warning",
      bgColor: "bg-amber-50 dark:bg-amber-950/30",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {cards.map((card) => (
        <div
          key={card.label}
          className="flex items-center gap-4 rounded-xl border border-border bg-card p-5 shadow-sm"
        >
          <div className={`rounded-lg p-3 ${card.bgColor}`}>
            <card.icon className={`h-5 w-5 ${card.color}`} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{card.label}</p>
            {loading ? (
              <div className="mt-1 h-7 w-12 animate-pulse rounded bg-muted" />
            ) : (
              <p className="text-2xl font-bold">{card.value}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
