import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
        secondary: "border-slate-700 bg-slate-800/90 text-slate-300",
        gold: "border-amber-400/40 bg-amber-400/15 text-amber-300",
        live: "border-red-500/40 bg-red-500/15 text-red-300",
        blue: "border-sky-500/40 bg-sky-500/15 text-sky-300",
        muted: "border-slate-800 bg-slate-900 text-slate-400",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
