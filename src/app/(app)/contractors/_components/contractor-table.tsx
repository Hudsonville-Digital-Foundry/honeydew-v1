"use client"

import { useRouter, useSearchParams } from "next/navigation"
import type { contractors } from "@/db/schema"

type Contractor = typeof contractors.$inferSelect

export function ContractorTable({ contractors: data }: { contractors: Contractor[] }) {
  const router = useRouter()
  const searchParams = useSearchParams()

  function openDetail(id: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("id", id)
    router.push(`/contractors?${params.toString()}`, { scroll: false })
  }

  if (data.length === 0) {
    return (
      <p className="text-muted-foreground text-sm text-center py-8">
        No contractors yet. Add your first contractor to get started.
      </p>
    )
  }

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="text-left font-medium px-3 py-2">Name</th>
            <th className="text-left font-medium px-3 py-2 hidden sm:table-cell">Company</th>
            <th className="text-left font-medium px-3 py-2 hidden md:table-cell">Specialty</th>
            <th className="text-left font-medium px-3 py-2 hidden lg:table-cell">Phone</th>
            <th className="text-left font-medium px-3 py-2 hidden lg:table-cell">Last Service</th>
          </tr>
        </thead>
        <tbody>
          {data.map((c) => (
            <tr
              key={c.id}
              tabIndex={0}
              onClick={() => openDetail(c.id)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetail(c.id); } }}
              className="border-b cursor-pointer hover:bg-muted/50 transition-colors"
            >
              <td className="px-3 py-2.5 font-medium">{c.name}</td>
              <td className="px-3 py-2.5 text-muted-foreground hidden sm:table-cell">{c.company ?? "—"}</td>
              <td className="px-3 py-2.5 text-muted-foreground hidden md:table-cell">{c.specialty ?? "—"}</td>
              <td className="px-3 py-2.5 text-muted-foreground hidden lg:table-cell">{c.phone ?? "—"}</td>
              <td className="px-3 py-2.5 text-muted-foreground hidden lg:table-cell">
                {c.lastServiceDate
                  ? new Intl.DateTimeFormat("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    }).format(new Date(c.lastServiceDate))
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
