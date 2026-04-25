"use client";

import { Button, Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@honeydew/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useCreateContractor } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

type Props = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
};

export function AddContractorSheet({ open: openProp, onOpenChange, hideTrigger }: Props = {}) {
  const { homeId } = useDb();
  const createContractor = useCreateContractor(homeId);
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [specialty, setSpecialty] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await createContractor.mutateAsync({
      name: name.trim(),
      company: company.trim() || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
      specialty: specialty.trim() || null,
      notes: null,
      lastServiceDate: null,
    });
    setName("");
    setCompany("");
    setPhone("");
    setEmail("");
    setSpecialty("");
    setOpen(false);
  }

  const inputClass =
    "border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none";

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          setName("");
          setCompany("");
          setPhone("");
          setEmail("");
          setSpecialty("");
        }
      }}
    >
      {!hideTrigger && (
        <SheetTrigger asChild>
          <Button variant="anchor" size="pill-sm">
            <Plus className="h-4 w-4" />
            Add a contractor
          </Button>
        </SheetTrigger>
      )}

      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add a contractor</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="contractor-name" className="text-sm font-medium">
              Name <span className="text-destructive">*</span>
            </label>
            <input
              id="contractor-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mike's Plumbing"
              className={inputClass}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="contractor-specialty" className="text-sm font-medium">
              Specialty
            </label>
            <input
              id="contractor-specialty"
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="e.g. Plumbing"
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="contractor-company" className="text-sm font-medium">
              Company
            </label>
            <input
              id="contractor-company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g. Mike's Services LLC"
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="contractor-phone" className="text-sm font-medium">
              Phone
            </label>
            <input
              id="contractor-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. (555) 867-5309"
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="contractor-email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="contractor-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. mike@example.com"
              className={inputClass}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              type="submit"
              variant="anchor"
              size="pill"
              disabled={!name.trim() || createContractor.isPending}
              className="flex-1"
            >
              Add it
            </Button>
            <Button type="button" variant="whisper" size="pill" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
