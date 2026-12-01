import type { ComponentProps } from "react";
import { cn } from "cn";
import { FieldGroup } from "@/components/ui/field";

/** Tighter field spacing for nested forms inside the blueprint editor and queue dialog. */
export function CompactFieldGroup({ className, ...props }: ComponentProps<typeof FieldGroup>) {
  return <FieldGroup className={cn("gap-4", className)} {...props} />;
}
