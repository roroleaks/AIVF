import { Users } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Compact patient/data-source selector. Replaces the row of one button per
 * stored patient that used to sit at the top of every workflow page.
 */
export function DataSourcePicker({
  records,
  selected,
  onSelect,
}: {
  records: { id: string; name: string }[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  if (records.length === 0) return null;
  return (
    <Select value={selected} onValueChange={onSelect}>
      <SelectTrigger
        aria-label="Data source"
        className="h-8 w-auto min-w-[12rem] gap-2 rounded-lg text-xs print:hidden"
      >
        <Users className="size-3.5 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="draft">Current draft</SelectItem>
        {records.map((r) => (
          <SelectItem key={r.id} value={r.id}>
            {r.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
