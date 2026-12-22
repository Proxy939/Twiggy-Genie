"use client";
import { useEffect, useRef, type ReactNode } from "react";

const VARIANT = {
  // Full screen below sm; the caller sets the width (max-w-dish-modal, max-w-confirm).
  center:
    "inset-0 m-auto h-fit max-h-[calc(100dvh-4rem)] w-[calc(100%-2rem)] rounded-modal shadow-modal animate-pop-in max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:rounded-none",
  drawer: "inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-drawer shadow-modal animate-slide-in-right max-sm:max-w-none",
};

/** Native modal <dialog>: top layer, inert page, Escape and scrim click close, focus returns to the opener. */
export function Dialog({
  open,
  onClose,
  label,
  variant = "center",
  className = "",
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  variant?: keyof typeof VARIANT;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) {
      d?.showModal();
      // showModal focuses the first focusable child; React's autoFocus runs before it, so children mark the target instead.
      d?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && d?.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => open && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`fixed overflow-y-auto overscroll-contain border-2 border-ink-900 bg-cream p-0 text-ink-900 ${VARIANT[variant]} ${className}`}
    >
      {/* Children cover the whole box, so a click that lands on <dialog> itself is a scrim click. */}
      {open && <div className="flex min-h-full flex-col">{children}</div>}
    </dialog>
  );
}
