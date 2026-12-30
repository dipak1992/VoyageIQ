"use client";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button, IconButton } from "./button";
import { focusSoon, lastControl } from "./focus";
import { openSheet } from "./sheet-history";

const Leave = createContext<() => void>(() => {});
/** The Cancel button for a dialog's footer. Asks first when there are unsaved edits. */
export function DialogCancel({ children = "Cancel", disabled }: { children?: string; disabled?: boolean }) {
  return (
    <Button kind="secondary" onClick={useContext(Leave)} disabled={disabled}>
      {children}
    </Button>
  );
}
/** A dialog on desktop and a bottom sheet on phones. Native <dialog> handles focus, Escape and the page behind it.
 *  Mount it only while open. Set `dirty` while there are unsaved edits. The X, Escape, Back, the backdrop and `DialogCancel` then ask first.
 *  Focus starts on `data-autofocus` when there is one. It returns to the control that opened the dialog, or close to where that was. */
export function Dialog({
  title,
  onClose,
  children,
  footer,
  dirty = false,
}: {
  title: string;
  dirty?: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const leaving = useRef(false),
    ref = useRef<HTMLDialogElement>(null),
    id = useId(),
    [asking, setAsking] = useState(false),
    editing = useRef<HTMLElement>(null),
    leave = () => {
      if (!dirty) return onClose();
      const at = document.activeElement as HTMLElement | null;
      if (!asking) editing.current = at?.matches("input,select,textarea") && ref.current?.contains(at) ? at : null;
      setAsking(true);
    },
    latest = useRef(leave),
    pressed = useRef<EventTarget>(null);
  useEffect(() => {
    latest.current = leave;
  });
  useEffect(() => {
    if (asking && dirty) ref.current?.querySelector<HTMLElement>("[data-stay]")?.focus();
  }, [asking, dirty]);
  useEffect(() => openSheet(() => latest.current()), []);
  useEffect(() => {
    const dialog = ref.current!,
      opener = lastControl(),
      key = opener?.closest<HTMLElement>("[data-return]")?.dataset.return,
      section = opener?.closest("section"),
      overflow = document.documentElement.style.overflow;
    leaving.current = false;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    document.documentElement.style.overflow = "hidden";
    // A keyboard opening shrinks the sheet. Keep the field being typed in on screen.
    const shrink = new ResizeObserver(() => {
      const at = document.activeElement;
      if (at?.matches("input,select,textarea") && dialog.contains(at)) at.scrollIntoView({ block: "nearest" });
    });
    shrink.observe(dialog);
    return () => {
      shrink.disconnect();
      leaving.current = true;
      dialog.close();
      document.documentElement.style.overflow = overflow;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      else
        focusSoon(
          () =>
            (key && document.querySelector<HTMLElement>(`[data-return="${key}"]`)) ||
            (section?.isConnected && section.querySelector<HTMLElement>("h2,h3")) ||
            document.querySelector<HTMLElement>("main h1"),
        );
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className="st-dialog st"
      onClose={e => {
        // Browsers may close on a second Escape whatever the page says. Ask the owner, and reopen if it keeps the dialog.
        const dialog = e.currentTarget;
        // A development effect replay can reopen before the first queued close event.
        if (dialog.open || e.target !== dialog || leaving.current) return;
        leave();
        setTimeout(() => {
          if (dialog.isConnected && !dialog.open) dialog.showModal();
        });
      }}
      onCancel={e => {
        e.preventDefault();
        leave();
      }}
      onPointerDown={e => {
        pressed.current = e.target;
      }}
      onClick={e => {
        // Selecting text and letting go outside the dialog must not close it.
        if (e.target === e.currentTarget && pressed.current === e.currentTarget) leave();
      }}
    >
      <div className="flex items-center justify-between gap-3 border-b border-line py-3 pl-5 pr-3">
        <h2 id={id} className="st-heading">
          {title}
        </h2>
        <IconButton label="Close" onClick={leave}>
          <X />
        </IconButton>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 [@media(max-height:30rem)]:overflow-visible [@media(max-height:30rem)]:overscroll-auto">
        {children}
      </div>
      {asking && dirty ? (
        <div key="ask" className="border-t border-line bg-surface px-5 py-3">
          <p role="alert" className="font-semibold">
            You have unsaved changes.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Button
              data-stay=""
              onClick={() => {
                setAsking(false);
                focusSoon(() => editing.current ?? ref.current?.querySelector<HTMLElement>("input,select,textarea"));
              }}
            >
              Keep editing
            </Button>
            <Button kind="secondary" className="text-over" onClick={onClose}>
              Discard changes
            </Button>
          </div>
        </div>
      ) : (
        footer && (
          <Leave.Provider value={leave}>
            <div key="foot" className="st-foot flex flex-col gap-2 border-t border-line bg-surface px-5 py-3 sm:flex-row-reverse">
              {footer}
            </div>
          </Leave.Provider>
        )
      )}
    </dialog>
  );
}
