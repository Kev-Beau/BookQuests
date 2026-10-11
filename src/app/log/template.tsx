// Templates re-instantiate on every navigation entry, unlike layouts.
// This guarantees /log always mounts fresh: arriving from anywhere starts
// at the search screen, never on a previous session's completed screen.
export default function LogTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
