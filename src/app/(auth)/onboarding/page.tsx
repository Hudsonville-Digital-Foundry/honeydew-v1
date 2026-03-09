"use client"

import { useState } from "react"
import Image from "next/image"
import { completeOnboarding } from "@/features/home/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"
import { DEFAULT_MAINTENANCE_ITEMS } from "@/features/home/default-maintenance"

type Step = 1 | 2 | 3

export default function OnboardingPage() {
  const [step, setStep] = useState<Step>(1)
  const [name, setName] = useState("")
  const [address, setAddress] = useState("")
  const [inviteEmails, setInviteEmails] = useState<string[]>([""])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  function updateEmail(index: number, value: string) {
    const updated = [...inviteEmails]
    updated[index] = value
    setInviteEmails(updated)
  }

  async function finish(emails: string[]) {
    setLoading(true)
    setError("")
    try {
      await completeOnboarding({ name, address, inviteEmails: emails })
    } catch {
      setError("Something went wrong. Please try again.")
      setLoading(false)
    }
  }

  if (step === 1) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-1 text-center">
          <Image src="/icon.png" alt="Honeydew" width={48} height={28} />
          <p className="text-muted-foreground text-sm mt-1">Step 1 of 3</p>
          <h1 className="text-lg font-semibold">Name your home</h1>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) setStep(2)
          }}
          className="flex flex-col gap-4"
        >
          <Field>
            <FieldLabel>Home name</FieldLabel>
            <Input
              type="text"
              placeholder="The Smith House"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </Field>

          <Field>
            <FieldLabel>
              Address{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </FieldLabel>
            <Input
              type="text"
              placeholder="123 Main St, Springfield, IL"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </Field>

          <Button type="submit" size="lg">
            Continue →
          </Button>
        </form>
      </div>
    )
  }

  if (step === 2) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-1 text-center">
          <Image src="/icon.png" alt="Honeydew" width={48} height={28} />
          <p className="text-muted-foreground text-sm mt-1">Step 2 of 3</p>
          <h1 className="text-lg font-semibold">Your maintenance schedule</h1>
          <p className="text-muted-foreground text-sm">
            Here&apos;s what we&apos;ll set up for you
          </p>
        </div>

        <ul className="flex flex-col gap-2">
          {DEFAULT_MAINTENANCE_ITEMS.map((item) => (
            <li key={item.title} className="flex items-start gap-2 text-sm">
              <span className="text-muted-foreground mt-0.5 shrink-0">•</span>
              <span>
                <span className="font-medium">{item.title}</span>
                <span className="text-muted-foreground ml-1">
                  {item.intervalType === "seasonal"
                    ? `— every ${item.season}`
                    : `— every ${item.intervalValue} ${item.intervalType}`}
                </span>
              </span>
            </li>
          ))}
        </ul>

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="lg"
            onClick={() => setStep(1)}
            className="flex-1"
          >
            ← Back
          </Button>
          <Button size="lg" onClick={() => setStep(3)} className="flex-1">
            Continue →
          </Button>
        </div>
      </div>
    )
  }

  // Step 3
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-1 text-center">
        <Image src="/icon.png" alt="Honeydew" width={48} height={28} />
        <p className="text-muted-foreground text-sm mt-1">Step 3 of 3</p>
        <h1 className="text-lg font-semibold">Invite household members</h1>
        <p className="text-muted-foreground text-sm">
          Add collaborators to your home
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {inviteEmails.map((email, i) => (
          <Field key={i}>
            <FieldLabel>
              {i === 0 ? "Email address" : `Email address ${i + 1}`}
            </FieldLabel>
            <Input
              type="email"
              placeholder="partner@example.com"
              value={email}
              onChange={(e) => updateEmail(i, e.target.value)}
              autoFocus={i === 0}
            />
          </Field>
        ))}

        <button
          type="button"
          onClick={() => setInviteEmails([...inviteEmails, ""])}
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground transition-colors w-fit"
        >
          + Add another
        </button>
      </div>

      {error && <FieldError>{error}</FieldError>}

      <div className="flex flex-col gap-2">
        <Button
          size="lg"
          onClick={() => finish(inviteEmails)}
          disabled={loading}
        >
          {loading ? "Setting up your home..." : "Finish setup"}
        </Button>
        <button
          type="button"
          onClick={() => finish([])}
          disabled={loading}
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground transition-colors"
        >
          Skip for now
        </button>
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={() => setStep(2)}
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground transition-colors"
        >
          ← Back
        </button>
      </div>
    </div>
  )
}
