import { createHmac, timingSafeEqual } from "crypto"

const SECRET = () => process.env.BETTER_AUTH_SECRET!

interface UnsubscribePayload {
  userId: string
  homeId: string
}

export function createUnsubscribeToken(payload: UnsubscribePayload): string {
  const data = `${payload.userId}:${payload.homeId}`
  const signature = createHmac("sha256", SECRET()).update(data).digest("hex")
  return Buffer.from(`${data}:${signature}`).toString("base64url")
}

export function verifyUnsubscribeToken(token: string): UnsubscribePayload | null {
  try {
    const decoded = Buffer.from(token, "base64url").toString()
    const parts = decoded.split(":")
    if (parts.length !== 3) return null

    const [userId, homeId, signature] = parts
    const expected = createHmac("sha256", SECRET())
      .update(`${userId}:${homeId}`)
      .digest("hex")

    const sigBuffer = Buffer.from(signature, "hex")
    const expectedBuffer = Buffer.from(expected, "hex")

    if (sigBuffer.length !== expectedBuffer.length) return null
    if (!timingSafeEqual(sigBuffer, expectedBuffer)) return null

    return { userId, homeId }
  } catch {
    return null
  }
}
