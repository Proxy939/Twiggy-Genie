/** "Open · 10:00–23:00" in green or "Closed · …" in chilli. The hours are the backend string as given. */
export function StatusLine({ isOpen, hours }: { isOpen: boolean; hours: string }) {
  return (
    <p className={`text-meta font-semibold ${isOpen ? "text-leaf-700" : "text-chilli-700"}`}>
      {isOpen ? "Open" : "Closed"}
      {hours && <span className="font-normal text-ink-600"> · {hours.replace("-", "–")}</span>}
    </p>
  );
}
