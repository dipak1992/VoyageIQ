"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

// Mount only while open. Native modal dialogs isolate background focus and
// restore focus on close, including when the parent removes the dialog.
export function ModalDialog({ label, onDismiss, children }: {
  label: string;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={event => { event.preventDefault(); onDismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) onDismiss(); }}
      className="m-auto max-h-[95dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-transparent p-0 text-foreground [overflow-wrap:anywhere] backdrop:bg-black/60 backdrop:backdrop-blur-sm [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-blue-700"
    >
      {children}
    </dialog>
  );
}
