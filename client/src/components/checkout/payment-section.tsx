import { WalletIcon } from "@/components/ui/icons";

/** The only payment option. It is a demo: nothing is charged. */
export function PaymentSection() {
  return (
    <label className="flex items-center gap-3 rounded-input border-2 border-ink-900 bg-surface-50 p-3.5 shadow-btn">
      <input type="radio" name="payment" checked readOnly className="size-4 accent-ink-900" />
      <WalletIcon width={20} height={20} className="shrink-0 text-ink-700" />
      <span className="flex flex-col">
        <span className="text-body font-semibold text-ink-900">Pay on delivery</span>
        <span className="text-meta text-ink-600">Demo: no payment is taken.</span>
      </span>
    </label>
  );
}
