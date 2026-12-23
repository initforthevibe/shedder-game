/** Page wrapper for the felt-table identity (scopes `.ft-page` styles). */
export function FeltPage({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={className ? `ft-page ${className}` : "ft-page"}>{children}</div>;
}
