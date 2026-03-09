import { Button, Text, Section, Row, Column, Link } from "@react-email/components"
import { BaseLayout } from "./base-layout"

const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://honeydew.app"

interface MaintenanceItem {
  title: string
  dueLabel: string
}

interface MaintenanceDigestEmailProps {
  userName: string
  overdueItems: MaintenanceItem[]
  upcomingItems: MaintenanceItem[]
  unsubscribeUrl: string
}

const heading = { fontSize: "20px", fontWeight: "600" as const, lineHeight: "28px", margin: "0 0 16px" }
const sectionTitle = { fontSize: "12px", fontWeight: "600" as const, textTransform: "uppercase" as const, letterSpacing: "0.05em", color: "#71717a", margin: "0 0 8px" }
const itemRow = { padding: "8px 0", borderBottom: "1px solid #e4e4e7" }
const itemTitle = { fontSize: "14px", fontWeight: "500" as const, color: "#27272a", margin: "0" }
const itemDue = { fontSize: "12px", color: "#71717a", margin: "2px 0 0" }
const button = { backgroundColor: "#18181b", borderRadius: "8px", color: "#ffffff", display: "inline-block" as const, fontSize: "14px", fontWeight: "500" as const, lineHeight: "1", padding: "12px 24px", textDecoration: "none" }
const unsubscribeText = { fontSize: "12px", color: "#71717a", margin: "24px 0 0", textAlign: "center" as const }
const unsubscribeLink = { color: "#71717a", textDecoration: "underline" }

export function MaintenanceDigestEmail({
  userName,
  overdueItems,
  upcomingItems,
  unsubscribeUrl,
}: MaintenanceDigestEmailProps) {
  const totalItems = overdueItems.length + upcomingItems.length
  const preview = `${totalItems} maintenance item${totalItems === 1 ? "" : "s"} need${totalItems === 1 ? "s" : ""} attention`

  return (
    <BaseLayout preview={preview}>
      <Text style={heading}>Hi {userName}, you have maintenance to handle</Text>

      {overdueItems.length > 0 && (
        <Section style={{ marginBottom: "16px" }}>
          <Text style={sectionTitle}>Overdue</Text>
          {overdueItems.map((item, i) => (
            <Row key={i} style={itemRow}>
              <Column>
                <Text style={itemTitle}>{item.title}</Text>
                <Text style={itemDue}>{item.dueLabel}</Text>
              </Column>
            </Row>
          ))}
        </Section>
      )}

      {upcomingItems.length > 0 && (
        <Section style={{ marginBottom: "16px" }}>
          <Text style={sectionTitle}>Coming up</Text>
          {upcomingItems.map((item, i) => (
            <Row key={i} style={itemRow}>
              <Column>
                <Text style={itemTitle}>{item.title}</Text>
                <Text style={itemDue}>{item.dueLabel}</Text>
              </Column>
            </Row>
          ))}
        </Section>
      )}

      <Section style={{ marginTop: "24px" }}>
        <Button
          href={`${baseUrl}/maintenance`}
          style={button}
        >
          View maintenance
        </Button>
      </Section>

      <Text style={unsubscribeText}>
        <Link href={unsubscribeUrl} style={unsubscribeLink}>
          Unsubscribe from maintenance reminders
        </Link>
      </Text>
    </BaseLayout>
  )
}

export default MaintenanceDigestEmail
