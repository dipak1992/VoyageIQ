let queue: string[] = [],
  timer: ReturnType<typeof setTimeout> | undefined;
/** Reads a change out once, through one status region that stays on the page. Messages sent together are read together. */
export function announce(text: string) {
  // "$20 – $40" is read as "$20 to $40". Screen readers often skip the dash.
  const message = text.replaceAll(" – ", " to ");
  let region = document.getElementById("st-status");
  if (!region) {
    region = document.createElement("div");
    region.id = "st-status";
    region.setAttribute("role", "status");
    region.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
    document.body.append(region);
  }
  region.textContent = "";
  if (!queue.includes(message)) queue.push(message);
  clearTimeout(timer);
  timer = setTimeout(() => {
    region.textContent = queue.join(" ");
    queue = [];
  }, 180);
}
