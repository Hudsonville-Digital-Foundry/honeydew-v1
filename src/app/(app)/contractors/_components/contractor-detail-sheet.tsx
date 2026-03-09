"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  createContractor,
  updateContractor,
  deleteContractor,
} from "@/features/contractors/actions"
import type { contractors } from "@/db/schema"
import { toast } from "sonner"

type Contractor = typeof contractors.$inferSelect

export function ContractorDetailSheet({
  contractor,
}: {
  contractor: Contractor | "new"
}) {
  const isNew = contractor === "new"
  const router = useRouter()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()

  const [name, setName] = useState(isNew ? "" : contractor.name)
  const [company, setCompany] = useState(isNew ? "" : contractor.company ?? "")
  const [phone, setPhone] = useState(isNew ? "" : contractor.phone ?? "")
  const [email, setEmail] = useState(isNew ? "" : contractor.email ?? "")
  const [specialty, setSpecialty] = useState(isNew ? "" : contractor.specialty ?? "")
  const [notes, setNotes] = useState(isNew ? "" : contractor.notes ?? "")

  function close() {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("id")
    router.push(`/contractors?${params.toString()}`, { scroll: false })
  }

  function handleFieldUpdate(fields: Parameters<typeof updateContractor>[1]) {
    if (isNew) return
    startTransition(async () => {
      try {
        await updateContractor(contractor.id, fields)
        toast.success("Saved")
      } catch {
        toast.error("Failed to save")
      }
    })
  }

  function handleCreate() {
    if (!name.trim()) return
    startTransition(async () => {
      try {
        const created = await createContractor({
          name: name.trim(),
          company: company.trim() || undefined,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          specialty: specialty.trim() || undefined,
          notes: notes.trim() || undefined,
        })
        toast.success("Contractor created")
        const params = new URLSearchParams(searchParams.toString())
        params.set("id", created.id)
        router.push(`/contractors?${params.toString()}`, { scroll: false })
      } catch {
        toast.error("Failed to create contractor")
      }
    })
  }

  function handleDelete() {
    if (isNew) return
    startTransition(async () => {
      await deleteContractor(contractor.id)
      close()
    })
  }

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="sr-only">
            {isNew ? "New contractor" : "Contractor details"}
          </SheetTitle>
        </SheetHeader>

        <div className="flex flex-col overflow-y-auto gap-6 px-4">
          {/* Name */}
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => {
              if (!isNew && name.trim() && name !== contractor.name) {
                handleFieldUpdate({ name })
              }
            }}
            placeholder="Contractor name"
            className="text-lg font-semibold border-none shadow-none px-0 focus-visible:ring-0"
          />

          {/* Company */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Company</span>
            <Input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              onBlur={() => {
                if (!isNew && company !== (contractor.company ?? "")) {
                  handleFieldUpdate({ company: company || null })
                }
              }}
              placeholder="Company name"
            />
          </div>

          {/* Specialty */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Specialty</span>
            <Input
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              onBlur={() => {
                if (!isNew && specialty !== (contractor.specialty ?? "")) {
                  handleFieldUpdate({ specialty: specialty || null })
                }
              }}
              placeholder="e.g. Plumbing, Electrical, HVAC"
            />
          </div>

          {/* Phone */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Phone</span>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onBlur={() => {
                if (!isNew && phone !== (contractor.phone ?? "")) {
                  handleFieldUpdate({ phone: phone || null })
                }
              }}
              placeholder="Phone number"
            />
          </div>

          {/* Email */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Email</span>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => {
                if (!isNew && email !== (contractor.email ?? "")) {
                  handleFieldUpdate({ email: email || null })
                }
              }}
              placeholder="Email address"
            />
          </div>

          {/* Notes */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Notes</span>
            <Textarea
              placeholder="Add notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => {
                if (!isNew && notes !== (contractor.notes ?? "")) {
                  handleFieldUpdate({ notes: notes || null })
                }
              }}
              rows={4}
            />
          </div>

          {/* Footer */}
          {isNew ? (
            <Button onClick={handleCreate} disabled={!name.trim()}>
              Create Contractor
            </Button>
          ) : (
            <div className="flex items-center justify-between border-t pt-4 mt-2">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm">
                    Delete contractor
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this contractor?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will remove all links to tasks and maintenance items. This can&apos;t be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={handleDelete}>
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <span className="text-xs text-muted-foreground">
                Created{" "}
                {new Intl.DateTimeFormat("en-US", {
                  month: "short",
                  day: "numeric",
                }).format(new Date(contractor.createdAt))}
              </span>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
