/** FSSAI-style veg / non-veg mark. */
export function DietMark({ veg }: { veg: boolean }) {
  const c = veg ? "border-diet-veg" : "border-diet-nonveg"; const d = veg ? "bg-diet-veg" : "bg-diet-nonveg";
  return <span className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border-[1.5px] ${c}`} role="img" aria-label={veg ? "Vegetarian" : "Non-vegetarian"} title={veg ? "Vegetarian" : "Non-vegetarian"}><span className={`h-2 w-2 rounded-full ${d}`} /></span>;
}
