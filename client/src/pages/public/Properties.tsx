import { useEffect, useState } from "react";
import PublicLayout from "../../components/PublicLayout";
import SectionHeading from "../../components/ui/SectionHeading";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Reveal from "../../components/Reveal";
import { api } from "../../lib/api";
import type { PropertyListing } from "../../lib/types";

export default function Properties() {
  const [properties, setProperties] = useState<PropertyListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    api.get<{ properties: PropertyListing[] }>("/properties")
      .then(({ data }) => { if (active) setProperties(data.properties); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <PublicLayout><section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
    <Reveal><SectionHeading eyebrow="Properties" title="Current Property Listings" subtitle="Browse properties and land currently listed by Sky Vision Infra & Developers." /></Reveal>
    <Reveal><div className="mb-8 rounded-md border border-gold/40 bg-gold/10 p-4 text-sm text-navy">Availability and pricing can change. Contact our team to confirm current details before making a decision.</div></Reveal>
    {loading ? <p className="py-12 text-center text-sm text-charcoal/60">Loading properties…</p> : failed ? <p role="alert" className="py-12 text-center text-sm text-red-700">Property listings are temporarily unavailable. Please try again later.</p> : properties.length === 0 ? <Card className="py-12 text-center"><h2 className="text-lg font-semibold text-navy">No current listings</h2><p className="mt-2 text-sm text-charcoal/65">Please contact our team for upcoming properties and availability.</p></Card> : <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">{properties.map((property) => <Reveal key={property.id}><Card className="h-full !overflow-hidden !p-0"><div className="flex h-48 items-center justify-center bg-lightbg text-sm text-charcoal/40">{property.imageUrl ? <img src={property.imageUrl} alt={property.title} className="h-full w-full object-cover" /> : "Photo coming soon"}</div><div className="p-5"><div className="mb-3 flex items-start justify-between gap-3"><h2 className="text-lg font-semibold text-navy">{property.title}</h2><Badge tone={property.status === "AVAILABLE" ? "gold" : "neutral"}>{property.status[0] + property.status.slice(1).toLowerCase()}</Badge></div><p className="text-sm text-charcoal/70">{property.location}</p><p className="mt-1 text-sm text-charcoal/70">{property.size}</p>{property.price && <p className="mt-3 font-semibold text-navy">{property.price}</p>}{property.description && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-charcoal/70">{property.description}</p>}<a href="/contact" className="mt-5 inline-flex rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy/90">Ask about this property</a></div></Card></Reveal>)}</div>}
  </section></PublicLayout>;
}
