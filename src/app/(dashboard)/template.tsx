// Re-mounted on every navigation inside the dashboard, so each page
// eases in instead of snapping. Pure CSS (see `animate-page-in` in
// globals.css) and disabled automatically by prefers-reduced-motion.
export default function DashboardTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="h-full animate-page-in">{children}</div>;
}
