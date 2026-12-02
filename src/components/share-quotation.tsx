"use client";

import { useSyncExternalStore } from "react";
import { Copy, Mail, MessageCircle, Share2 } from "lucide-react";
import { useToast } from "@/components/toaster";
import { buttonVariants } from "@/components/ui/button";

type Props = {
  /** Public path of the client's view link, e.g. /api/public/quotation/abc… (null = link disabled). */
  sharePath: string | null;
  /** Staff-only path of the saved PDF, used to attach the file in the native share sheet. */
  pdfPath: string;
  fileName: string;
  subject: string;
  /** Message body; the link is appended. */
  message: string;
  whatsapp: string | null;
  email: string | null;
};

const noSubscribe = () => () => {};

let fileShare: boolean | undefined;
function detectFileShare() {
  if (fileShare === undefined) {
    try {
      const probe = new File([""], "x.pdf", { type: "application/pdf" });
      fileShare = typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] });
    } catch {
      fileShare = false;
    }
  }
  return fileShare;
}

/**
 * Share a saved quotation: WhatsApp / email with the client link, copy link, or the
 * device share sheet (phones) which attaches the PDF itself.
 */
export function ShareQuotation({ sharePath, pdfPath, fileName, subject, message, whatsapp, email }: Props) {
  const toast = useToast();
  // Browser-only values: empty / false during server render, real values after hydration.
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const canShareFiles = useSyncExternalStore(noSubscribe, detectFileShare, () => false);

  const link = sharePath && origin ? `${origin}${sharePath}` : null;
  const text = link ? `${message}\n\nView / download the quotation (PDF):\n${link}` : message;
  const btn = buttonVariants({ variant: "ghost", size: "xs" });

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Client link copied");
    } catch {
      window.prompt("Copy this link:", link);
    }
  }

  async function nativeShare() {
    try {
      const res = await fetch(pdfPath);
      if (!res.ok) throw new Error();
      const file = new File([await res.blob()], fileName, { type: "application/pdf" });
      await navigator.share({ files: [file], title: subject, text: message });
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast.error("Couldn't open the share sheet. Use Download PDF instead.");
    }
  }

  return (
    <div className="flex flex-wrap justify-end gap-1">
      {canShareFiles && (
        <button type="button" onClick={nativeShare} className={btn} title="Share the PDF file (WhatsApp, Viber, email…)">
          <Share2 /> Share PDF
        </button>
      )}
      {link && (
        <>
          <a
            href={`https://wa.me/${whatsapp ?? ""}?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={btn}
            title={whatsapp ? `Send on WhatsApp to ${whatsapp}` : "Send on WhatsApp"}
          >
            <MessageCircle /> WhatsApp
          </a>
          <a
            href={`mailto:${email ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`}
            className={btn}
            title={email ? `Email ${email}` : "Email"}
          >
            <Mail /> Email
          </a>
          <button type="button" onClick={copy} className={btn} title="Copy the client's view link">
            <Copy /> Copy link
          </button>
        </>
      )}
    </div>
  );
}
