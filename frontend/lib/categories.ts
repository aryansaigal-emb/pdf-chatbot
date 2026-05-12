import { Category, CategoryMeta } from "@/types";

export const CATEGORIES: CategoryMeta[] = [
  { value: "civil", label: "Civil, Structural and Foundation", shortLabel: "Civil", color: "text-blue-400", bg: "bg-blue-500", border: "border-blue-400" },
  { value: "electrical", label: "Electrical Engineering", shortLabel: "Electrical", color: "text-yellow-300", bg: "bg-yellow-400", border: "border-yellow-300" },
  { value: "piping", label: "Piping Design and Materials", shortLabel: "Piping", color: "text-emerald-400", bg: "bg-emerald-500", border: "border-emerald-400" },
  { value: "quality", label: "Quality, Inspection and Certification", shortLabel: "Quality", color: "text-rose-400", bg: "bg-rose-500", border: "border-rose-400" },
  { value: "instrument_control", label: "Instrumentation and Control", shortLabel: "Instrument Control", color: "text-violet-400", bg: "bg-violet-500", border: "border-violet-400" },
];

export function categoryMeta(category: Category): CategoryMeta {
  return CATEGORIES.find((item) => item.value === category) ?? CATEGORIES[0];
}
