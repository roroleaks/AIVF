import type { ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * Collapses a row of secondary buttons (print, export, copy, navigation
 * shortcuts) into one "Actions" menu. Existing buttons are passed as
 * children unchanged, so their handlers keep working.
 */
export function MoreActions({
  children,
  label = "Actions",
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className={cn("gap-1.5 print:hidden", className)}>
          <MoreHorizontal className="size-4" />
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className={cn(
          "w-60 p-1.5",
          // Re-skin the passed buttons as menu rows.
          "[&_a]:w-full [&_a]:justify-start [&_button]:w-full [&_button]:justify-start",
          "[&_a]:border-0 [&_button]:border-0 [&_a]:shadow-none [&_button]:shadow-none",
          "[&_a]:bg-transparent [&_button]:bg-transparent [&_a]:text-foreground [&_button]:text-foreground",
          "[&_a:hover]:bg-muted [&_button:hover]:bg-muted",
        )}
      >
        <div className="grid gap-0.5 [&>div]:contents">{children}</div>
      </PopoverContent>
    </Popover>
  );
}
