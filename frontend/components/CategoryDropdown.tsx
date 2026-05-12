"use client";

import { ChevronDown, Folder } from "lucide-react";
import { Category } from "@/types";
import { CATEGORIES, categoryMeta } from "@/lib/categories";
import { cn } from "@/lib/utils";

interface Props {
  value: Category | "";
  onChange: (value: Category) => void;
  compact?: boolean;
}

export function CategoryDropdown({ value, onChange, compact }: Props) {
  const meta = value ? categoryMeta(value) : null;
  return (
    <label className={cn("relative block", compact ? "w-full" : "w-full max-w-md")}>
      <Folder className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as Category)}
        className={cn(
          "h-12 w-full appearance-none rounded-lg border bg-slate-950/80 pl-11 pr-10 text-sm font-semibold text-slate-100 outline-none transition",
          meta ? meta.border : "border-slate-700",
          "focus:ring-2 focus:ring-emerald-400/40"
        )}
      >
        <option value="" disabled>
          Select a category...
        </option>
        {CATEGORIES.map((category) => (
          <option key={category.value} value={category.value}>
            {category.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </label>
  );
}
