"use server";

import { randomBytes } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { customers, projects, quotationItems, quotationSends, sendChannelEnum } from "@/db/schema";
import { authorize } from "@/lib/dal";
import { contractTotals } from "@/lib/finance";
import { toDb } from "@/lib/money";
import { buildSnapshot } from "@/lib/quotation-snapshot";
import { isUuid } from "@/lib/utils";
import { fromZod, optionalText, requiredText, type ActionState } from "@/lib/validation";
import { revalidateProject, run, UserError, withCodeRetry } from "./_run";

const newToken = () => randomBytes(24).toString("base64url");

const sendSchema = z.object({
  channel: z.enum(sendChannelEnum.enumValues),
  recipientName: requiredText("Recipient", 150),
  recipientEmail: optionalText(150).refine((v) => v === null || z.email().safeParse(v).success, "Enter a valid email"),
  recipientPhone: optionalText(40),
  notes: optionalText(1000),
});

/**
 * Save a frozen copy of the quotation as sent (next revision number) with a client share link,
 * and move a DRAFT quotation to SENT. Re-sending an already sent / approved quotation just logs a new copy.
 */
export async function sendQuotation(projectId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await authorize("editQuotation");
    if (!isUuid(projectId)) throw new UserError("Unknown project");
    const parsed = sendSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return fromZod(parsed.error);
    const d = parsed.data;

    const [row] = await db
      .select({ project: projects, customer: customers })
      .from(projects)
      .innerJoin(customers, eq(projects.customerId, customers.id))
      .where(eq(projects.id, projectId));
    if (!row) throw new UserError("Unknown project");
    const items = await db
      .select()
      .from(quotationItems)
      .where(and(eq(quotationItems.projectId, projectId), eq(quotationItems.isActive, true)));
    if (!items.length) throw new UserError("Add at least one BOQ item before sending the quotation.");

    const snapshot = buildSnapshot(row.project, row.customer, items);
    if (row.project.status === "DRAFT") snapshot.project.status = "SENT";
    const net = contractTotals(row.project, items).net;

    const revision = await withCodeRetry(async () => {
      const [last] = await db
        .select({ r: quotationSends.revision })
        .from(quotationSends)
        .where(eq(quotationSends.projectId, projectId))
        .orderBy(desc(quotationSends.revision))
        .limit(1);
      const rev = (last?.r ?? 0) + 1;
      await db.insert(quotationSends).values({
        projectId,
        revision: rev,
        channel: d.channel,
        recipientName: d.recipientName,
        recipientEmail: d.recipientEmail,
        recipientPhone: d.recipientPhone,
        notes: d.notes,
        netTotal: toDb(net),
        snapshot,
        shareToken: newToken(),
        createdBy: user.id,
      });
      return rev;
    });

    if (row.project.status === "DRAFT") {
      await db.update(projects).set({ status: "SENT" }).where(and(eq(projects.id, projectId), eq(projects.status, "DRAFT")));
    }
    revalidateProject(projectId);
    return { ok: true, message: `Rev ${revision} saved. Use the share buttons in "Sent quotations" to send it to ${d.recipientName}.` };
  });
}

/** Turn the client's view link off (e.g. sent to the wrong person) or issue a fresh one. */
export async function setShareLink(sendId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    await authorize("editQuotation");
    if (!isUuid(sendId)) throw new UserError("Unknown quotation copy");
    const enable = fd.get("enable") === "1";
    const [s] = await db
      .update(quotationSends)
      .set({ shareToken: enable ? newToken() : null })
      .where(eq(quotationSends.id, sendId))
      .returning({ projectId: quotationSends.projectId, revision: quotationSends.revision });
    if (!s) throw new UserError("Unknown quotation copy");
    revalidateProject(s.projectId);
    return { ok: true, message: enable ? `New share link created for Rev ${s.revision}` : `Share link for Rev ${s.revision} disabled` };
  });
}
