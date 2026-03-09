import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { magicLink } from "better-auth/plugins"
import { db } from "@/db"
import { resend } from "@/lib/email"
import { MagicLinkEmail } from "@/emails/magic-link"
import { PasswordResetEmail } from "@/emails/password-reset"
import { EmailVerificationEmail } from "@/emails/email-verification"

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
  emailAndPassword: {
    enabled: true,
    sendResetPassword: async ({ user, url }) => {
      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL!,
        to: user.email,
        subject: "Reset your password",
        react: PasswordResetEmail({ url }),
      })
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL!,
        to: user.email,
        subject: "Verify your email",
        react: EmailVerificationEmail({ url }),
      })
    },
    sendOnSignUp: true,
  },
  plugins: [
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        await resend.emails.send({
          from: process.env.RESEND_FROM_EMAIL!,
          to: email,
          subject: "Sign in to Honeydew",
          react: MagicLinkEmail({ url }),
        })
      },
    }),
    // TODO: add passkey plugin when upgrading better-auth
  ],
  trustedOrigins: [process.env.BETTER_AUTH_URL!],
})
