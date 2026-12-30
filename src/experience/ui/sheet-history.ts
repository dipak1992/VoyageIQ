/** Phone Back closes an open sheet and stays on the page. One history entry stands for "a sheet is open",
 *  and swapping one sheet for another reuses it. Links inside a sheet must use `replace`.
 *  Going to another page after closing a sheet must wait for `afterSheets`. Otherwise the step back
 *  that removes the entry can cancel the navigation. */
const sheets: { close: () => void }[] = [];
let returning = false,
  timer: ReturnType<typeof setTimeout> | undefined;
const waiting: (() => void)[] = [];
const marked = () => !!window.history.state?.stSheet;

/** Waits a moment, so closing one sheet and opening the next counts as one change. */
function settle() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (returning) return;
    if (sheets.length && !marked()) window.history.pushState({ ...window.history.state, stSheet: true }, "");
    else if (!sheets.length && marked()) {
      returning = true;
      window.history.back();
    } else if (!sheets.length) waiting.splice(0).forEach(run => run());
  }, 20);
}
function onPop() {
  if (returning) returning = false;
  // An editor with unsaved changes stays open and asks. `settle` gives it its entry back.
  else if (sheets.length && !marked()) sheets.at(-1)!.close();
  settle();
}
/** Runs once every sheet is closed and its history entry is gone. */
export function afterSheets(run: () => void) {
  waiting.push(run);
  settle();
}
export function openSheet(close: () => void) {
  const sheet = { close };
  window.addEventListener("popstate", onPop);
  sheets.push(sheet);
  settle();
  return () => {
    sheets.splice(sheets.indexOf(sheet), 1);
    settle();
  };
}
