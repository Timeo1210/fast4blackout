import type { SimpleIcon } from "simple-icons";
import { cn } from "@/lib/utils";

interface SimpleIconProps {
  icon: SimpleIcon;
  className?: string;
  size?: number;
}

export const SimpleIconComponent = ({
  icon,
  className,
  size = 24,
}: SimpleIconProps) => {
  return (
    <svg
      className={cn("inline-block", className)}
      fill="currentColor"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      role="img"
    >
      <title>{icon.title}</title>
      <path d={icon.path} />
    </svg>
  );
};
