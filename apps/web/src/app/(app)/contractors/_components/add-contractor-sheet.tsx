"use client";

import { Button, Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@honeydew/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useContractors, useDb } from "@/lib/db";

export function AddContractorSheet() {
  const { homeId } = useDb();
  const { collection } = useContractors();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setSaving(true);
    try {
      const now = new Date();
      const tx = collection.insert({
        id: crypto.randomUUID(),
        homeId,
        name: name.trim(),
        company: company.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        specialty: specialty.trim() || null,
        notes: null,
        lastServiceDate: null,
        createdAt: now,
        updatedAt: now,
      });
      await tx.isPersisted.promise;
      setName("");
      setCompany("");
      setPhone("");
      setEmail("");
      setSpecialty("");
      setOpen(false);
    } catch {
      setError("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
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
          setError(null);
        }
      }}
    >
      <SheetTrigger asChild>
        <Button size="sm">
          <Plus className="mr-1.5 h-4 w-4" />
          Add contractor
        </Button>
      </SheetTrigger>

      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add contractor</SheetTitle>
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

          {error && <p className="text-destructive text-sm">{error}</p>}

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving || !name.trim()} className="flex-1">
              {saving ? "Saving…" : "Add contractor"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
