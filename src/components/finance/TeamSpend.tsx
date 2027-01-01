import React from "react";
import { formatCurrency } from "@/lib/utils/formatters";

/** Spending per team, largest first. Every bar carries its own name and amount. */
export function TeamSpend({
  data,
}: {
  data: { name: string; total: number }[];
}) {
  const teams = [...data].sort((a, b) => b.total - a.total);
  const largest = Math.max(0, ...teams.map((team) => team.total));

  return (
    <section aria-labelledby="team-spend" className="space-y-4">
      <h2 id="team-spend" className="section-title">
        Spending by team
      </h2>
      {teams.length === 0 ? (
        <p className="text-sm text-muted-foreground">No claims yet</p>
      ) : (
        <ul className="space-y-4 sm:space-y-3">
          {teams.map((team) => (
            <li
              key={team.name}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_7.5rem]"
            >
              <span className="break-words">{team.name}</span>
              <span className="text-right font-semibold tabular-nums sm:order-last">
                {formatCurrency(team.total)}
              </span>
              <span aria-hidden="true" className="col-span-2 sm:col-span-1">
                <span
                  className="block h-2.5 rounded-sm bg-primary sm:h-5"
                  style={{
                    width: `${largest > 0 ? (Math.max(0, team.total) / largest) * 100 : 0}%`,
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
