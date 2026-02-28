export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col">
      {/* TODO: public nav */}
      <main className="flex-1">{children}</main>
      {/* TODO: footer */}
    </div>
  )
}
