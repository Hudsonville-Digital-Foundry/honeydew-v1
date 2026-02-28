import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { magicLink } from "better-auth/plugins"
import { db } from "@/db"
import { resend } from "@/lib/email"

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
  emailAndPassword: {
    enabled: true,
  },
  plugins: [
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        await resend.emails.send({
          from: process.env.RESEND_FROM_EMAIL!,
          to: email,
          subject: "Sign in to Honeydew",
          html: `<p>Click <a href="${url}">here</a> to sign in. Link expires in 10 minutes.</p>`,
        })
      },
    }),
    // TODO: add passkey plugin when upgrading better-auth
  ],
  trustedOrigins: [process.env.BETTER_AUTH_URL!],
})
