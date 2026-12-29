import { useEffect, useState, type FormEvent } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import FormField from "../../components/FormField";
import { adminNavItems } from "./adminNav";
import { api } from "../../lib/api";
import { useToast } from "../../components/ToastProvider";
import type { PropertyListing, PropertyStatus } from "../../lib/types";

type PropertyForm = Pick<PropertyListing, "title" | "location" | "description" | "size" | "price" | "status">;
const emptyForm: PropertyForm = { title: "", location: "", description: "", size: "", price: "", status: "DRAFT" };
const statuses: PropertyStatus[] = ["DRAFT", "AVAILABLE", "RESERVED", "SOLD"];

export default function AdminProperties() {
  const { toast } = useToast();
  const [items, setItems] = useState<PropertyListing[]>([]);
  const [form, setForm] = useState<PropertyForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const { data } = await api.get<{ properties: PropertyListing[] }>("/properties/manage");
      setItems(data.properties);
    } catch { toast("Unable to load properties.", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const edit = (item: PropertyListing) => {
    setEditingId(item.id);
    setForm({ title: item.title, location: item.location, description: item.description, size: item.size, price: item.price ?? "", status: item.status });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.title.trim() || !form.location.trim() || !form.size.trim()) {
      toast("Enter a title, location, and size.", "error"); return;
    }
    setBusy(true);
    try {
      const payload = { ...form, price: form.price?.trim() || null };
      if (editingId) await api.put(`/properties/${editingId}`, payload);
      else await api.post("/properties", payload);
      toast(editingId ? "Property updated." : "Property saved.", "success");
      setForm(emptyForm); setEditingId(null); await load();
    } catch { toast("Unable to save property.", "error"); }
    finally { setBusy(false); }
  };

  const upload = async (id: string, file?: File) => {
    if (!file) return;
    if (!file.type.match(/^image\/(jpeg|png|webp)$/)) { toast("Choose a JPEG, PNG, or WebP image.", "error"); return; }
    if (file.size > 5 * 1024 * 1024) { toast("Images must be 5 MB or smaller.", "error"); return; }
    setBusy(true);
    try {
      await api.post(`/properties/${id}/image`, file, { headers: { "Content-Type": file.type } });
      toast("Property image uploaded.", "success"); await load();
    } catch { toast("Unable to upload image. Check that R2 storage is configured.", "error"); }
    finally { setBusy(false); }
  };

  const remove = async (item: PropertyListing) => {
    if (!window.confirm(`Delete “${item.title}”?`)) return;
    try { await api.delete(`/properties/${item.id}`); toast("Property deleted.", "success"); await load(); }
    catch { toast("Unable to delete property.", "error"); }
  };

  return <DashboardLayout title="Admin Panel" navItems={adminNavItems}>
    <div className="mb-6"><h1 className="text-2xl font-bold text-navy">Property listings</h1><p className="mt-1 text-sm text-charcoal/60">Draft listings stay private. Available, reserved, and sold listings appear on the public Properties page.</p></div>
    <Card className="mb-8">
      <h2 className="mb-4 text-lg font-semibold text-navy">{editingId ? "Edit listing" : "Add a listing"}</h2>
      <form onSubmit={save}>
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Property name" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={120} />
          <FormField label="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required maxLength={160} />
          <FormField label="Size / plot details" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} required maxLength={120} placeholder="e.g. 1,200–2,400 sq. ft. plots" />
          <FormField label="Price (optional)" value={form.price ?? ""} onChange={(e) => setForm({ ...form, price: e.target.value })} maxLength={120} placeholder="e.g. Contact for price" />
          <label className="mb-4 block text-sm font-medium text-charcoal">Listing status<select className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as PropertyStatus })}>{statuses.map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}</select></label>
          <label className="mb-4 block text-sm font-medium text-charcoal md:col-span-2">Description<textarea className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" rows={3} maxLength={3000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        </div>
        <div className="flex gap-3"><Button type="submit" disabled={busy}>{busy ? "Saving…" : editingId ? "Update listing" : "Save listing"}</Button>{editingId && <Button type="button" variant="secondary" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel</Button>}</div>
      </form>
    </Card>
    <div className="space-y-4">{loading ? <p>Loading listings…</p> : items.length === 0 ? <Card>No property listings yet.</Card> : items.map((item) => <Card key={item.id} className="!p-4"><div className="flex flex-col gap-4 sm:flex-row sm:items-center">{item.imageUrl && <img src={item.imageUrl} alt="" className="h-24 w-32 rounded-lg object-cover" />}<div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-navy">{item.title}</h3><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{item.status}</span></div><p className="text-sm text-charcoal/65">{item.location} · {item.size}</p>{item.price && <p className="text-sm text-charcoal/65">{item.price}</p>}</div><div className="flex flex-wrap gap-2"><label className="cursor-pointer rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-navy hover:bg-slate-50">{item.imageUrl ? "Change photo" : "Add photo"}<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy} onChange={(e) => { void upload(item.id, e.target.files?.[0]); e.currentTarget.value = ""; }} /></label><Button type="button" variant="secondary" onClick={() => edit(item)}>Edit</Button><Button type="button" variant="danger" onClick={() => void remove(item)}>Delete</Button></div></div></Card>)}</div>
  </DashboardLayout>;
}
