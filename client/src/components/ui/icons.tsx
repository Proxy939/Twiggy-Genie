import type { SVGProps } from "react";

type Props = SVGProps<SVGSVGElement>;

const base: Props = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.85,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export const MapPinIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M12 21s-6.5-5.35-6.5-11a6.5 6.5 0 1 1 13 0c0 5.65-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.2" />
  </svg>
);

export const SearchIcon = (p: Props) => (
  <svg {...base} {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const BagIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M6 8h12l-1 12H7L6 8Z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </svg>
);

export const ClockIcon = (p: Props) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const StarIcon = (p: Props) => (
  <svg {...base} fill="currentColor" stroke="none" {...p}>
    <path d="m12 2.6 2.86 5.8 6.4.93-4.63 4.51 1.09 6.37L12 17.2l-5.72 3.01 1.09-6.37-4.63-4.51 6.4-.93L12 2.6Z" />
  </svg>
);

export const SparkIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M12 3 14.3 9.7 21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3L12 3Z" />
  </svg>
);

export const StoreIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M4 10h16v10H4z" />
    <path d="M3 10 5 4h14l2 6" />
    <path d="M9 20v-5h6v5" />
  </svg>
);

export const BikeIcon = (p: Props) => (
  <svg {...base} {...p}>
    <circle cx="6.5" cy="17.5" r="3" />
    <circle cx="17.5" cy="17.5" r="3" />
    <path d="M6.5 17.5 10 9h4l2 5h-6.5M14 9l1.5-3H18" />
  </svg>
);

export const CarIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M5 16V12l2-5h10l2 5v4H5Z" />
    <path d="M4 12h16" />
    <circle cx="8" cy="16.5" r="1.8" />
    <circle cx="16" cy="16.5" r="1.8" />
  </svg>
);

export const HomeIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M3 11 12 4l9 7" />
    <path d="M5 10v10h14V10" />
  </svg>
);

export const CheckIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export const VolumeIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M11 5 6 9H3v6h3l5 4V5Z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
  </svg>
);

export const ChevronDownIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const PlusIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const MinusIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M5 12h14" />
  </svg>
);

export const ArrowLeftIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

export const SendIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
);

export const XIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const ChevronRightIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);

export const UserIcon = (p: Props) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
  </svg>
);

export const TrashIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M4 7h16M10 11v6M14 11v6" />
    <path d="M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
);

export const SlidersIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="8" cy="17" r="2" />
  </svg>
);

export const ArrowRightIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const FlameIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-1.5-2-1.5-3C7.5 10 6 12.5 6 15a6 6 0 0 0 6 6Z" />
  </svg>
);

export const InfoIcon = (p: Props) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);

export const WalletIcon = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z" />
    <path d="M4 7l11-3v3M16 13.5h.01" />
  </svg>
);

/** Indian veg / egg / non-veg mark: dot for veg and egg, triangle for non-veg. */
export function DietMark({ type }: { type: string }) {
  const color = type === "veg" ? "text-leaf-700" : type === "egg" ? "text-warn-500" : "text-chilli-700";
  const label = type === "veg" ? "Vegetarian" : type === "egg" ? "Contains egg" : "Non-vegetarian";
  return (
    <span
      role="img"
      title={label}
      aria-label={label}
      className={`inline-flex size-4 shrink-0 items-center justify-center rounded-xs border-[1.5px] border-current ${color}`}
    >
      {type !== "veg" && type !== "egg" ? (
        <svg viewBox="0 0 10 10" className="size-2" aria-hidden>
          <path d="M5 1.2 9 8.8H1Z" fill="currentColor" />
        </svg>
      ) : (
        <span className="size-1.5 rounded-full bg-current" />
      )}
    </span>
  );
}
