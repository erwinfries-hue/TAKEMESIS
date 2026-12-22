import type { ComponentType, ReactNode } from "react";
import type { IconProps } from "@/components/icons/icon-base";

/**
 * Circular icon badge + heading text — the premium report's top-level
 * section headings in the visual reference (docs/assets/
 * premium_report_visual_reference) always pair a heading with a round
 * icon badge; the live report had drifted to bare text headings. One
 * shared component so the badge treatment (size, color, radius) can't
 * drift between sections.
 */
export function SectionHeading({
  icon: Icon,
  children,
  className,
}: {
  icon: ComponentType<IconProps>;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2 className={`flex items-center gap-3 text-xl font-semibold text-brand-navy-900 ${className ?? ""}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-teal-100 text-brand-teal-700">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      {children}
    </h2>
  );
}
