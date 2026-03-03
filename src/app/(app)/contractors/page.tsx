import { Suspense } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { getContractors, getContractor } from "@/features/contractors/queries"
import { ContractorTable } from "./_components/contractor-table"
import { ContractorDetailSheet } from "./_components/contractor-detail-sheet"
import { SearchBar } from "./_components/search-bar"

export default async function ContractorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams

  const [contractorsData, selectedContractor] = await Promise.all([
    getContractors(params.search),
    params.id && params.id !== "new"
      ? getContractor(params.id)
      : Promise.resolve(null),
  ])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Contractors</h1>
        <Button asChild size="sm">
          <Link href="/contractors?id=new">
            <Plus data-icon="inline-start" />
            Add Contractor
          </Link>
        </Button>
      </div>

      <Suspense>
        <SearchBar />
      </Suspense>

      <ContractorTable contractors={contractorsData} />

      {params.id === "new" && <ContractorDetailSheet contractor="new" />}
      {selectedContractor && (
        <ContractorDetailSheet
          key={selectedContractor.id}
          contractor={selectedContractor}
        />
      )}
    </div>
  )
}
