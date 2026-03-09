import { Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Upload } from "lucide-react"
import {
  getDocuments,
  getDocument,
  getStorageUsage,
  getTaskOptions,
  getMaintenanceOptions,
  getContractorOptions,
} from "@/features/documents/queries"
import { DocumentList } from "./_components/document-list"
import { UploadDialog } from "./_components/upload-dialog"

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams

  const filters = {
    category: params.category as
      | "warranty"
      | "manual"
      | "receipt"
      | "permit"
      | "other"
      | undefined,
    search: params.search,
  }

  const [
    documentsData,
    selectedDocument,
    storage,
    taskOptions,
    maintenanceOptions,
    contractorOptions,
  ] = await Promise.all([
    getDocuments(filters),
    params.id ? getDocument(params.id) : Promise.resolve(null),
    getStorageUsage(),
    getTaskOptions(),
    getMaintenanceOptions(),
    getContractorOptions(),
  ])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Documents</h1>
        <UploadDialog
          usedBytes={storage.usedBytes}
          limitBytes={storage.limitBytes}
        >
          <Button>
            <Upload className="size-4" data-icon="inline-start" />
            Upload
          </Button>
        </UploadDialog>
      </div>

      <Suspense>
        <DocumentList
          documents={documentsData}
          selectedDocument={selectedDocument}
          taskOptions={taskOptions}
          maintenanceOptions={maintenanceOptions}
          contractorOptions={contractorOptions}
        />
      </Suspense>
    </div>
  )
}
