"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useRef, useTransition } from "react"
import { Input } from "@/components/ui/input"

export function SearchBar() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function handleChange(value: string) {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (value.trim()) {
        params.set("search", value.trim())
      } else {
        params.delete("search")
      }
      params.delete("id")
      startTransition(() => {
        router.push(`/contractors?${params.toString()}`, { scroll: false })
      })
    }, 300)
  }

  return (
    <Input
      type="text"
      placeholder="Search contractors..."
      defaultValue={searchParams.get("search") ?? ""}
      onChange={(e) => handleChange(e.target.value)}
    />
  )
}
