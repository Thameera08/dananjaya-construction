import type { Customer, Project, QuotationItem, QuotationSnapshot } from "@/db/schema";

/** Plain-JSON copy of everything the quotation PDF prints. */
export function buildSnapshot(project: Project, customer: Customer, items: QuotationItem[]): QuotationSnapshot {
  const { approvedAt: _a, budgetInitializedAt: _b, createdAt: _c, ...p } = project;
  const { createdAt: _d, ...c } = customer;
  return { project: p, customer: c, items: items.filter((i) => i.isActive) };
}

/** Compare only what the client sees, so status changes don't count as "edited since sent". */
export function snapshotFingerprint(s: QuotationSnapshot): string {
  const p = s.project;
  return JSON.stringify([
    p.title, p.siteAddress, p.quotationNumber, p.quotationDate, p.validUntil, p.discountPercent, p.advancePercent,
    p.exclusionsNotes, p.bankName, p.bankAccountNo, p.bankAccountName,
    s.customer.name, s.customer.contactPerson, s.customer.phone, s.customer.address,
    [...s.items]
      .sort((a, b) => a.itemCode.localeCompare(b.itemCode))
      .map((i) => [i.itemCode, i.workCategory, i.description, i.unit, i.quantity, i.clientRate, i.quotedValue]),
  ]);
}

/** Sri Lankan numbers → international digits for wa.me links (077 123 4567 → 94771234567). */
export function whatsappNumber(phone: string | null | undefined): string | null {
  const d = (phone ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.length === 10 && d.startsWith("0")) return `94${d.slice(1)}`;
  if (d.length === 9) return `94${d}`;
  return d;
}
