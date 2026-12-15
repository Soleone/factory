import type { Job } from "@/backend/types.ts";

/** How many of a job's items are finished, for a job that repeats the same work over a number of them. */
export function ItemCount({ items }: { items: NonNullable<Job["items"]> }) {
  return (
    <span
      aria-label={`${items.done} of ${items.of} items finished`}
      className="text-lg font-semibold whitespace-nowrap tabular-nums"
    >
      {items.done}
      <span className="text-sm font-normal text-muted-foreground"> / {items.of}</span>
    </span>
  );
}

export const itemProgress = ({ items }: Job) => (items ? items.done / items.of : undefined);
