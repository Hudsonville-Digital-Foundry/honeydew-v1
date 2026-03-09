"use client"

import { Suspense, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"

type Mode = "magic-link" | "password"

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const callbackUrl = searchParams.get("callbackUrl") ?? "/dashboard"
  const [mode, setMode] = useState<Mode>("magic-link")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setLoading(true)

    if (mode === "magic-link") {
      const { error } = await authClient.signIn.magicLink({
        email,
        callbackURL: callbackUrl,
      })
      if (error) {
        setError(error.message ?? "Something went wrong")
      } else {
        setSent(true)
      }
    } else {
      const { error } = await authClient.signIn.email({
        email,
        password,
        callbackURL: callbackUrl,
      })
      if (error) {
        setError(error.message ?? "Invalid email or password")
      } else {
        router.push(callbackUrl)
      }
    }

    setLoading(false)
  }

  if (sent) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="text-4xl">📬</span>
          <h1 className="text-lg font-semibold">Check your inbox</h1>
          <p className="text-muted-foreground text-sm">
            We sent a sign-in link to <strong>{email}</strong>
          </p>
        </div>
        <Button
          variant="outline"
          size="lg"
          onClick={() => {
            setSent(false)
            setEmail("")
          }}
        >
          Use a different email
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-1 text-center">
        <Image src="/icon.png" alt="Honeydew" width={48} height={28} />
        <h1 className="mt-1 text-lg font-semibold">Welcome back</h1>
        <p className="text-muted-foreground text-sm">Sign in to your account</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field>
          <FieldLabel>Email</FieldLabel>
          <Input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
        </Field>

        {mode === "password" && (
          <Field>
            <FieldLabel>Password</FieldLabel>
            <Input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <div className="flex justify-end">
              <button
                type="button"
                className="text-xs text-muted-foreground hover:underline"
                onClick={async () => {
                  if (!email) {
                    setError("Enter your email first to reset your password")
                    return
                  }
                  setError("")
                  await fetch("/api/auth/request-password-reset", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, redirectTo: "/login" }),
                  })
                  setSent(true)
                }}
              >
                Forgot password?
              </button>
            </div>
          </Field>
        )}

        {error && <FieldError>{error}</FieldError>}

        <Button type="submit" size="lg" disabled={loading}>
          {loading
            ? mode === "magic-link"
              ? "Sending link..."
              : "Signing in..."
            : mode === "magic-link"
              ? "Send me a sign-in link"
              : "Sign in"}
        </Button>
      </form>

      <div className="text-center text-sm text-muted-foreground">
        {mode === "magic-link" ? (
          <button
            type="button"
            onClick={() => {
              setMode("password")
              setError("")
            }}
            className="underline underline-offset-4 transition-colors hover:text-foreground"
          >
            Sign in with password instead
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode("magic-link")
              setError("")
            }}
            className="underline underline-offset-4 transition-colors hover:text-foreground"
          >
            Email me a sign-in link instead
          </button>
        )}
      </div>

      <div className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link
          href="/register"
          className="underline underline-offset-4 transition-colors hover:text-foreground"
        >
          Sign up
        </Link>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}
