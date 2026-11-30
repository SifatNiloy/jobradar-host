/** This page still uses the original slate-based styles; `legacy-ui` keeps them readable in light mode. */
export default function LegacyStyledLayout({ children }: { children: React.ReactNode }) {
  return <div className="legacy-ui">{children}</div>;
}
