import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { quotationSends } from "@/db/schema";
import { authorize } from "@/lib/dal";
import { renderQuotationPdf } from "@/lib/pdf";
import { getProjectData } from "@/lib/queries";
import { isUuid } from "@/lib/utils";

/**
 * GET /api/projects/:id/quotation-pdf            → current (live) quotation
 * GET /api/projects/:id/quotation-pdf?sendId=…   → the exact copy saved when it was sent
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await authorize();
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }
  const { id } = await params;
  const sendId = new URL(req.url).searchParams.get("sendId");
  const download = new URL(req.url).searchParams.has("download");

  let bytes: Uint8Array;
  let name: string;
  if (sendId) {
    if (!isUuid(id) || !isUuid(sendId)) return new Response("Not found", { status: 404 });
    const [s] = await db.select().from(quotationSends).where(and(eq(quotationSends.id, sendId), eq(quotationSends.projectId, id)));
    if (!s) return new Response("Not found", { status: 404 });
    bytes = await renderQuotationPdf(s.snapshot.project, s.snapshot.customer, s.snapshot.items, { revision: s.revision });
    name = quotationFileName(s.snapshot.project.quotationNumber, s.snapshot.project.projectCode, s.revision);
  } else {
    const data = await getProjectData(id);
    if (!data) return new Response("Not found", { status: 404 });
    bytes = await renderQuotationPdf(data.project, data.customer, data.items);
    name = quotationFileName(data.project.quotationNumber, data.project.projectCode);
  }
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

function quotationFileName(number: string, code: string, rev?: number) {
  return `Quotation-${number.replace(/[^A-Za-z0-9]/g, "")}-${code}${rev ? `-Rev${rev}` : ""}.pdf`;
}
