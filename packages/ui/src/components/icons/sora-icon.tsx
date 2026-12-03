import { cn } from "@workspace/ui/lib/utils";

const sizes = {
  xs: "size-5.5",
  sm: "size-7",
  md: "size-8",
  lg: "size-12",
  xl: "size-14",
};

export const SORA_LOGO_PATH =
  "M400 50A50 50 0 0 0 450 100A50 50 0 0 1 500 150L500 350A50 50 0 0 1 450 400A50 50 0 0 0 400 450A50 50 0 0 1 350 500L150 500A50 50 0 0 1 100 450A50 50 0 0 0 50 400A50 50 0 0 1 0 350L0 150A50 50 0 0 1 50 100A50 50 0 0 0 100 50A50 50 0 0 1 150 0L350 0A50 50 0 0 1 400 50ZM100 150L100 350A50 50 0 0 0 150 400L350 400A50 50 0 0 0 400 350L400 150A50 50 0 0 0 350 100L150 100A50 50 0 0 0 100 150Z";

export function SoraIcon({
  size = "sm",
  className,
  ...props
}: {
  size?: keyof typeof sizes;
  className?: string;
} & React.ComponentProps<"svg">) {
  return (
    <svg
      className={cn(sizes[size], className)}
      fill="currentColor"
      viewBox="0 0 500 500"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <title>Sora UI</title>
      <g transform="translate(250 250) scale(0.8292) translate(-250 -250)">
        <path d={SORA_LOGO_PATH} />
      </g>
    </svg>
  );
}

export default SoraIcon;
