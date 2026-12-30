"use client";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { note } from "@/lib/measurement/browser";

import { useEffect, useState, useCallback } from "react";
import {
  X,
  Copy,
  Check,
  Download,
  Mail,
  Share2,
  Link2,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadTripPDF } from "@/lib/pdf";
import type { TripResponse } from "@/types/trip";

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  tripId: string;
  destinationName: string;
  country: string;
  days: number;
  trip: TripResponse;
}

export function ShareModal({
  isOpen,
  onClose,
  tripId,
  destinationName,
  country,
  days,
  trip,
}: ShareModalProps) {
  const [message, setMessage] = useState("");
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pdfDownloading, setPdfDownloading] = useState(false);

  const fetchShareUrl = useCallback(async () => {
    if (!tripId || shareUrl) return;
    setLoading(true);
    try {
      const res = await fetch("/api/trip/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId }),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (data.created) note("share_created", {}, tripId);
      setShareUrl(data.shareUrl);
      setMessage("");
    } catch {
      setMessage("Could not create a link. Please retry.");
    } finally {
      setLoading(false);
    }
  }, [tripId, shareUrl]);

  useEffect(() => {
    if (!isOpen) {
      setShareUrl(null);
      setMessage("");
    }
  }, [isOpen]);

  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [copied]);

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setMessage("Could not copy. Select the link and copy manually.");
    }
  };

  const shareText = `Check out this ${days}-day trip to ${destinationName}!`;

  const handleWhatsApp = () => {
    if (!shareUrl) return;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(shareText + " " + shareUrl)}`,
      "_blank"
    );
  };

  const handleTwitter = () => {
    if (!shareUrl) return;
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`,
      "_blank"
    );
  };

  const handleFacebook = () => {
    if (!shareUrl) return;
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
      "_blank"
    );
  };

  const handleEmail = () => {
    if (!shareUrl) return;
    window.open(
      `mailto:?subject=${encodeURIComponent(`SnapTrip: ${days}-day trip to ${destinationName}`)}&body=${encodeURIComponent(shareText + "\n\n" + shareUrl)}`,
      "_self"
    );
  };

  const handleDownloadPDF = async () => {
    setPdfDownloading(true);
    try {
      await downloadTripPDF(trip);
    } finally {
      setTimeout(() => setPdfDownloading(false), 1000);
    }
  };

  if (!isOpen) return null;

  return (
    <ModalDialog label="Share Trip Plan" onDismiss={onClose}>
      <div className="relative w-full rounded-2xl bg-white p-5 shadow-2xl [&_button]:max-w-full [&_button]:whitespace-normal [&_button]:h-auto [&_button]:min-h-9 dark:bg-zinc-900">
        {/* Close button */}
        <button
          aria-label="Close share dialog"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 pr-7 flex items-center gap-2">
          <Share2 className="h-5 w-5 text-emerald-800" />
          <h2 className="text-lg font-semibold">Share Trip Plan</h2>
        </div>

        {/* Share Card Preview */}
        <div className="mb-5 rounded-xl border border-zinc-200 bg-gradient-to-br from-emerald-50 to-sky-50 p-4 dark:border-zinc-700 dark:from-emerald-950/30 dark:to-sky-950/30">
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {destinationName}
          </p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">{country}</p>
          <div className="mt-2 flex items-center gap-3 text-xs text-zinc-600 dark:text-zinc-300">
            <span>{days} days</span>
          </div>
          <p className="mt-2 text-[10px] font-medium tracking-wide text-emerald-800 dark:text-emerald-400">
            Generated with SnapTrip AI
          </p>
        </div>

        {/* Shareable Link */}
        <div className="mb-4">
          <p className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Anyone with this link can see all stops, day themes, titles and times. The cost breakdown stays private.
          </p>
          {message && <p role="status" className="text-sm">{message}</p>}
          {!shareUrl && <Button disabled={loading} onClick={fetchShareUrl}>Create read-only link</Button>}
          {shareUrl && <Button variant="outline" disabled={loading} onClick={async () => {
            setLoading(true);
            const res = await fetch("/api/trip/publish", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ tripId, isPublic: false }),
            }).catch(() => null);
            if (res?.ok) setShareUrl(null);
            setMessage(res?.ok ? "Link revoked and listing removed." : "Could not revoke. Try again.");
            setLoading(false);
          }}>Revoke link and unpublish</Button>}
          <div className="mt-2 flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800">
              <Link2 className="h-4 w-4 shrink-0 text-zinc-400" />
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
              ) : (
                <span className="truncate text-sm text-zinc-600 dark:text-zinc-300">
                  {shareUrl || "No link selected"}
                </span>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-label="Copy share link"
              onClick={handleCopy}
              disabled={!shareUrl}
              className="shrink-0"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
          {copied && (
            <p className="mt-1 text-xs text-emerald-800">
              Link copied to clipboard!
            </p>
          )}
        </div>

        {/* Social Share Buttons */}
        <div className="mb-4">
          <p className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Share via
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              onClick={handleWhatsApp}
              disabled={!shareUrl}
              className="flex flex-col items-center gap-1 rounded-xl border border-zinc-200 p-3 transition-colors hover:bg-emerald-50 hover:border-emerald-200 disabled:opacity-40 disabled:cursor-not-allowed dark:border-zinc-700 dark:hover:bg-emerald-950/30 dark:hover:border-emerald-800"
            >
              <svg className="h-5 w-5 text-green-600" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-400">WhatsApp</span>
            </button>

            <button
              onClick={handleTwitter}
              disabled={!shareUrl}
              className="flex flex-col items-center gap-1 rounded-xl border border-zinc-200 p-3 transition-colors hover:bg-sky-50 hover:border-sky-200 disabled:opacity-40 disabled:cursor-not-allowed dark:border-zinc-700 dark:hover:bg-sky-950/30 dark:hover:border-sky-800"
            >
              <svg className="h-5 w-5 text-zinc-800 dark:text-zinc-200" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
              <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-400">X</span>
            </button>

            <button
              onClick={handleFacebook}
              disabled={!shareUrl}
              className="flex flex-col items-center gap-1 rounded-xl border border-zinc-200 p-3 transition-colors hover:bg-blue-50 hover:border-blue-200 disabled:opacity-40 disabled:cursor-not-allowed dark:border-zinc-700 dark:hover:bg-blue-950/30 dark:hover:border-blue-800"
            >
              <svg className="h-5 w-5 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-400">Facebook</span>
            </button>

            <button
              onClick={handleEmail}
              disabled={!shareUrl}
              className="flex flex-col items-center gap-1 rounded-xl border border-zinc-200 p-3 transition-colors hover:bg-orange-50 hover:border-orange-200 disabled:opacity-40 disabled:cursor-not-allowed dark:border-zinc-700 dark:hover:bg-orange-950/30 dark:hover:border-orange-800"
            >
              <Mail className="h-5 w-5 text-orange-500" />
              <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-400">Email</span>
            </button>
          </div>
        </div>

        {/* Download PDF */}
        <Button
          variant="outline"
          className="w-full"
          onClick={handleDownloadPDF}
          disabled={pdfDownloading}
        >
          {pdfDownloading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Download className="mr-2 h-4 w-4" />
          )}
          Download as PDF
        </Button>
      </div>
    </ModalDialog>
  );
}
