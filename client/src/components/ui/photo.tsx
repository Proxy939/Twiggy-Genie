import Image from "next/image";

/** Cover-cropped food photo. The caller sets the box: aspect-card, aspect-dish, aspect-square or a fixed size. */
export function Photo({
  src,
  alt,
  sizes,
  className = "",
  priority = false,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div className={`relative overflow-hidden bg-surface-100 ${className}`}>
      <Image src={src} alt={alt} fill sizes={sizes} preload={priority} className="object-cover" />
    </div>
  );
}
