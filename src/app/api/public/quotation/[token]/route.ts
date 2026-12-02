import { eq } from "drizzle-orm";
import { db } from "@/db";
import { quotationSends } from "@/db/schema";
import { renderQuotationPdf } from "@/lib/pdf";

/**
 * GET /api/public/quotation/:token — the client's view-only link to a quotation that was sent.
 * No login: the unguessable token is the permission, and staff can disable it at any time.
 * Only the frozen copy is ever served, never live project data.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return new Response("This link is not valid.", { status: 404 });
  const [s] = await db.select().from(quotationSends).where(eq(quotationSends.shareToken, token));
  if (!s) return new Response("This quotation link is no longer active. Please contact us for an updated copy.", { status: 404 });
  const p = s.snapshot.project;
  const bytes = await renderQuotationPdf(p, s.snapshot.customer, s.snapshot.items, { revision: s.revision });
  const name = `Quotation-${p.quotationNumber.replace(/[^A-Za-z0-9]/g, "")}-Rev${s.revision}.pdf`;
  const download = new URL(req.url).searchParams.has("download");
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}
