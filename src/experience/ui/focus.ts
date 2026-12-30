let pressed: HTMLElement | null = null;
if (typeof document !== "undefined")
  document.addEventListener("click", e => (pressed = (e.target as Element).closest?.<HTMLElement>("button,a[href]") ?? null), true);
/** The control someone just used. Safari doesn't focus a button when it is clicked, so remember the click too. */
export const lastControl = () => {
  const active = document.activeElement as HTMLElement | null;
  return active && active !== document.body && active.id !== "main" ? active : pressed;
};
/** Moves focus after the next paint, when the control a person just used has gone or something needs their attention. */
export function focusSoon(find: () => HTMLElement | null | undefined) {
  setTimeout(() => {
    const target = find();
    if (!target) return;
    if (!target.matches("a[href],button,input,select,textarea,summary,[tabindex]")) target.tabIndex = -1;
    target.focus();
  }, 30);
}
/** Smooth scrolling, unless the person asked for less motion. */
export const glide = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
/** Goes to the first field with an error. Its message is linked to it, so it is read out. */
export const focusInvalid = (root?: () => ParentNode | null | undefined) =>
  focusSoon(() =>
    (root?.() ?? document.querySelector("dialog[open]") ?? document).querySelector<HTMLElement>("[aria-invalid=true],[data-error]"),
  );
/** The page's answer, or its title. A safe place to land when the last control is gone. */
export const focusAnswer = () =>
  focusSoon(() => document.querySelector<HTMLElement>("main [data-answer]") ?? document.querySelector<HTMLElement>("main h1"));
