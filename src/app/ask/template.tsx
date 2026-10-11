// Templates re-instantiate on every navigation entry, so arriving at the
// desk always starts a fresh quiz, never a previous session's result.
export default function AskTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
