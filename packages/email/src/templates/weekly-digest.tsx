import { Heading, Hr, Row, Section, Text } from "@react-email/components";
import { BrandedButton } from "../components/branded-button";
import { Layout } from "../components/layout";
import { APP_URL, brand } from "../theme";

export type WeeklyDigestHome = {
  home: { id: string; name: string };
  overdue: { title: string; daysOverdue: number }[];
  dueThisWeek: { title: string; dueDay: string }[];
  openTasks: { title: string; dueLabel: string | null }[];
  recentCompletions: { title: string; completedAt: Date | string }[];
  expiringWarranties: { itemName: string; warrantyName: string; daysUntil: number }[];
  seasonalTasks: { title: string; description: string }[];
  stats: {
    inventoryCount: number;
    maintenanceCount: number;
    documentCount: number;
  };
};

export type WeeklyDigestEmailProps = {
  recipientName?: string;
  homes: WeeklyDigestHome[];
};

export const weeklyDigestSubject = (props: WeeklyDigestEmailProps) => {
  if (props.homes.length === 1) {
    return `Your home this week — ${props.homes[0].home.name}`;
  }
  return `Your homes this week (${props.homes.length})`;
};

const sectionTitleStyle = (color: string) => ({
  margin: "0 0 10px 0",
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase" as const,
  color,
});

const itemLeftStyle = {
  margin: 0,
  fontSize: 14,
  color: brand.text,
  padding: "6px 12px 6px 0",
  verticalAlign: "top" as const,
};

const itemRightStyle = {
  margin: 0,
  fontSize: 14,
  color: brand.textMuted,
  padding: "6px 0",
  verticalAlign: "top" as const,
  whiteSpace: "nowrap" as const,
  textAlign: "right" as const,
};

function ItemRow({ left, right, leftColor }: { left: string; right?: string; leftColor?: string }) {
  return (
    <Row>
      <td style={{ ...itemLeftStyle, color: leftColor ?? brand.text }}>{left}</td>
      <td style={itemRightStyle}>{right ?? ""}</td>
    </Row>
  );
}

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function HomeBlock({ home: h, multi }: { home: WeeklyDigestHome; multi: boolean }) {
  const {
    home,
    overdue,
    dueThisWeek,
    openTasks,
    recentCompletions,
    expiringWarranties,
    seasonalTasks,
    stats,
  } = h;

  return (
    <Section style={{ paddingBottom: multi ? 32 : 0 }}>
      {multi ? (
        <>
          <Heading
            as="h2"
            style={{
              margin: "0 0 12px 0",
              fontSize: 20,
              fontWeight: 500,
              color: brand.text,
              lineHeight: 1.2,
            }}
          >
            {home.name}
          </Heading>
          <Hr
            style={{
              border: "none",
              borderTop: `1px solid ${brand.border}`,
              margin: "0 0 20px 0",
            }}
          />
        </>
      ) : null}

      {overdue.length > 0 ? (
        <Section style={{ paddingBottom: 24 }}>
          <Text style={sectionTitleStyle(brand.destructive)}>Overdue</Text>
          {overdue.map((item) => (
            <ItemRow
              key={`overdue-${home.id}-${item.title}`}
              left={item.title}
              right={`${item.daysOverdue}d overdue`}
              leftColor={brand.destructive}
            />
          ))}
        </Section>
      ) : null}

      {dueThisWeek.length > 0 ? (
        <Section style={{ paddingBottom: 24 }}>
          <Text style={sectionTitleStyle(brand.primary)}>Due this week</Text>
          {dueThisWeek.map((item) => (
            <ItemRow
              key={`due-${home.id}-${item.title}`}
              left={item.title}
              right={item.dueDay}
            />
          ))}
        </Section>
      ) : null}

      {openTasks.length > 0 ? (
        <Section style={{ paddingBottom: 24 }}>
          <Text style={sectionTitleStyle(brand.primary)}>Open tasks</Text>
          {openTasks.map((item) => (
            <ItemRow
              key={`task-${home.id}-${item.title}`}
              left={item.title}
              right={item.dueLabel ?? ""}
            />
          ))}
        </Section>
      ) : null}

      {recentCompletions.length > 0 ? (
        <Section style={{ paddingBottom: 24 }}>
          <Text style={sectionTitleStyle(brand.success)}>Last week</Text>
          {recentCompletions.map((item) => (
            <ItemRow
              key={`done-${home.id}-${item.title}`}
              left={`✓  ${item.title}`}
              right={asDate(item.completedAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
              leftColor={brand.success}
            />
          ))}
        </Section>
      ) : null}

      {expiringWarranties.length > 0 ? (
        <Section style={{ paddingBottom: 24 }}>
          <Text style={sectionTitleStyle(brand.primary)}>Warranties</Text>
          {expiringWarranties.map((w) => (
            <ItemRow
              key={`warr-${home.id}-${w.itemName}-${w.warrantyName}`}
              left={`${w.itemName} — ${w.warrantyName}`}
              right={
                w.daysUntil < 0
                  ? `expired ${Math.abs(w.daysUntil)}d ago`
                  : `expires in ${w.daysUntil}d`
              }
            />
          ))}
        </Section>
      ) : null}

      {seasonalTasks.length > 0 ? (
        <Section style={{ paddingBottom: 24 }}>
          <Text style={sectionTitleStyle(brand.success)}>This season</Text>
          {seasonalTasks.map((t) => (
            <Section key={`season-${home.id}-${t.title}`} style={{ paddingBottom: 8 }}>
              <Text
                style={{
                  margin: 0,
                  fontSize: 14,
                  fontWeight: 500,
                  color: brand.text,
                }}
              >
                {t.title}
              </Text>
              <Text
                style={{
                  margin: "2px 0 0 0",
                  fontSize: 12,
                  color: brand.textMuted,
                  lineHeight: 1.5,
                }}
              >
                {t.description}
              </Text>
            </Section>
          ))}
        </Section>
      ) : null}

      <Text
        style={{
          margin: "0 0 8px 0",
          fontSize: 13,
          color: brand.textMuted,
        }}
      >
        {stats.inventoryCount} inventory items · {stats.maintenanceCount} maintenance schedules ·{" "}
        {stats.documentCount} documents
      </Text>
    </Section>
  );
}

export function WeeklyDigestEmail(props: WeeklyDigestEmailProps) {
  const { homes } = props;
  const multi = homes.length > 1;
  const headline = multi ? "Your homes this week." : "Your home this week.";
  const homeNames = homes.map((h) => h.home.name).join(", ");
  const preview = multi ? `Your week across ${homes.length} homes` : `Your home this week — ${homeNames}`;
  const footerNote = multi
    ? `You're receiving this because you're a member of ${homes.length} homes on Honeydew.`
    : `You're receiving this because you're a member of ${homeNames} on Honeydew.`;

  return (
    <Layout preview={preview} footerNote={footerNote}>
      <Heading
        style={{
          margin: "0 0 24px 0",
          fontSize: 28,
          fontWeight: 300,
          color: brand.text,
          lineHeight: 1.2,
        }}
      >
        {headline}
      </Heading>
      <Hr
        style={{
          border: "none",
          borderTop: `1px solid ${brand.border}`,
          margin: "0 0 24px 0",
        }}
      />

      {homes.map((h) => (
        <HomeBlock key={`home-${h.home.id}`} home={h} multi={multi} />
      ))}

      <Section style={{ paddingTop: 8, paddingBottom: 8 }}>
        <BrandedButton href={`${APP_URL}/dashboard`}>View your home →</BrandedButton>
      </Section>
    </Layout>
  );
}

export default WeeklyDigestEmail;
