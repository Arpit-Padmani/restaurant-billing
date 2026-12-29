import { useState } from "react";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { useAppData } from "../data/AppData";
import type { Category, MenuItem } from "../data/types";
import { fromPaise, rupees, toPaise } from "../lib/format";
import { Button, IconButton } from "../components/ui/Button";
import { DataTable } from "../components/ui/DataTable";
import { DietMark } from "../components/ui/DietMark";
import { FilterTabs } from "../components/ui/FilterTabs";
import { InputField, SelectField, TextareaField } from "../components/ui/InputField";
import { Modal } from "../components/ui/Modal";
import { Panel } from "../components/ui/Panel";
import { Pill } from "../components/ui/Pill";
import { useToast } from "../components/ui/Toast";
import { TopBarSlot } from "../components/layout/TopBar";

function ItemModal({ item, onClose }: { item?: MenuItem; onClose: () => void }) {
  const { state, actions } = useAppData(); const toast = useToast();
  const [f, setF] = useState({
    name: item?.name ?? "", categoryId: item?.categoryId ?? state.categories[0]?.id ?? "", price: item ? fromPaise(item.price) : "",
    desc: item?.desc ?? "", veg: item?.veg ?? true, available: item?.available ?? true,
  });
  const [err, setErr] = useState<Record<string, string>>({});
  const save = async () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Name is required.";
    if (!f.categoryId) e.categoryId = "Choose a category.";
    if (!(Number(f.price) > 0)) e.price = "Enter a price greater than 0.";
    setErr(e); if (Object.keys(e).length) return;
    const r = await actions.saveMenuItem({ name: f.name.trim(), categoryId: f.categoryId, price: toPaise(f.price), desc: f.desc.trim(), veg: f.veg, available: f.available }, item?.id);
    if (!r.ok) return toast(r.error, "error");
    toast(item ? "Item updated" : "Item added"); onClose();
  };
  const check = "h-5 w-5 accent-primary";
  return <Modal open title={item ? "Edit item" : "Add item"} onClose={onClose} confirmLabel="Save" onConfirm={save}>
    <InputField label="Name" value={f.name} error={err.name} onChange={e => setF({ ...f, name: e.target.value })} autoFocus />
    <SelectField label="Category" value={f.categoryId} onChange={e => setF({ ...f, categoryId: e.target.value })}>
      {state.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
    </SelectField>
    {err.categoryId && <p className="font-label text-label-sm text-error">{err.categoryId}</p>}
    <InputField label="Price (₹)" type="number" inputMode="decimal" min="0" step="0.01" value={f.price} error={err.price} onChange={e => setF({ ...f, price: e.target.value })} />
    <TextareaField label="Description" value={f.desc} onChange={e => setF({ ...f, desc: e.target.value })} />
    <label className="flex items-center gap-gutter-sm font-label text-label-md text-on-surface"><input type="checkbox" className={check} checked={f.veg} onChange={e => setF({ ...f, veg: e.target.checked })} />Vegetarian</label>
    <label className="flex items-center gap-gutter-sm font-label text-label-md text-on-surface"><input type="checkbox" className={check} checked={f.available} onChange={e => setF({ ...f, available: e.target.checked })} />Available</label>
  </Modal>;
}

function CategoriesModal({ onClose }: { onClose: () => void }) {
  const { state, actions } = useAppData(); const toast = useToast();
  const [list, setList] = useState<Category[]>(state.categories.map(c => ({ ...c })));
  const [error, setError] = useState("");
  const save = async () => {
    const r = await actions.saveCategories(list);
    if (!r.ok) { setError(r.error); return; }
    toast("Categories saved"); onClose();
  };
  return <Modal open wide title="Manage categories" onClose={onClose} confirmLabel="Save" onConfirm={save}>
    <div className="flex flex-col gap-gutter-sm">
      {list.map((c, i) => <div key={c.id} className="flex items-end gap-gutter-sm">
        <div className="flex-1"><InputField label={`Category ${i + 1}`} value={c.name} onChange={e => { setError(""); setList(l => l.map(x => x.id === c.id ? { ...x, name: e.target.value } : x)); }} /></div>
        <IconButton icon="delete" label={`Remove ${c.name || "category"}`} onClick={() => { setError(""); setList(l => l.filter(x => x.id !== c.id)); }} />
      </div>)}
    </div>
    <div><Button variant="secondary" icon="add" onClick={() => setList(l => [...l, { id: `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: "" }])}>Add category</Button></div>
    {error && <p role="alert" className="font-label text-label-md text-error">{error}</p>}
  </Modal>;
}

export function Menu() {
  const { state } = useAppData();
  const [cat, setCat] = useState("all"); const [q, setQ] = useState("");
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null); const [managing, setManaging] = useState(false);
  const [del, setDel] = useState<MenuItem | null>(null); const { actions } = useAppData(); const toast = useToast();
  const catName = (id: string) => state.categories.find(c => c.id === id)?.name ?? "—";
  const tabs = [{ value: "all", label: "All", count: state.menu.length }, ...state.categories.map(c => ({ value: c.id, label: c.name, count: state.menu.filter(m => m.categoryId === c.id).length }))];
  const term = q.trim().toLowerCase();
  const rows = state.menu.filter(m => (cat === "all" || m.categoryId === cat) && (!term || m.name.toLowerCase().includes(term) || m.desc.toLowerCase().includes(term)));
  return <>
    <TopBarSlot>
      <Button variant="secondary" icon="category" onClick={() => setManaging(true)}>Manage Categories</Button>
      <Button icon="add" onClick={() => setEditing("new")}>Add Item</Button>
    </TopBarSlot>
    <div className="flex flex-col gap-gutter-lg">
      <FilterTabs label="Filter by category" tabs={tabs} value={cat} onChange={setCat} />
      <div className="max-w-md"><InputField label="Search" icon="search" placeholder="Search menu items" value={q} onChange={e => setQ(e.target.value)} /></div>
      <Panel className="overflow-hidden"><DataTable rows={rows} rowKey={m => m.id} empty={{ icon: "restaurant_menu", title: "No items", text: "No menu items match your filters." }} columns={[
        { header: "Item", cell: m => <div className="flex items-start gap-gutter-sm"><div className="pt-1"><DietMark veg={m.veg} /></div>
          <div><p className="font-label text-label-lg text-on-surface">{m.name}</p>{m.desc && <p className="text-on-surface-variant">{m.desc}</p>}</div></div> },
        { header: "Category", cell: m => catName(m.categoryId) },
        { header: "Price", align: "right", cell: m => <span className="font-mono text-mono-md">{rupees(m.price)}</span> },
        { header: "Availability", cell: m => <Pill tone={m.available ? "free" : "neutral"}>{m.available ? "Available" : "Unavailable"}</Pill> },
        { header: "", align: "right", cell: m => <div className="flex justify-end gap-gutter-xs"><Button size="sm" variant="secondary" icon="edit" onClick={() => setEditing(m)}>Edit</Button><IconButton icon="delete" label={`Delete ${m.name}`} onClick={() => setDel(m)} /></div> },
      ]} /></Panel>
    </div>
    {editing && <ItemModal item={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    <ConfirmModal open={!!del} title="Delete menu item?" onClose={() => setDel(null)} onConfirm={async () => { const r = await actions.deleteMenuItem(del!.id); if (!r.ok) return toast(r.error, "error"); toast(`${del!.name} deleted`); setDel(null); }}>"{del?.name}" will be removed from the menu. Past bills keep their copy. To just hide it, mark it Unavailable instead.</ConfirmModal>
    {managing && <CategoriesModal onClose={() => setManaging(false)} />}
  </>;
}
