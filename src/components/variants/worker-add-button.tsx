import { PlusIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";

export function WorkerAddButton(
  props: Pick<ComponentProps<typeof Button>, "aria-label" | "disabled" | "onClick">,
) {
  return (
    <Button
      {...props}
      type="button"
      variant="ghost"
      size="icon-xs"
      className="size-4 rounded-sm text-muted-foreground"
    >
      <PlusIcon aria-hidden />
    </Button>
  );
}
