/** Shows "Sep 3 – Sep 9" and reads "Sep 3 to Sep 9". Screen readers often skip a dash or an arrow. */
export function Spoken({ children: text }: { children: string }) {
  if (!/ [–→] /.test(text)) return text;
  return (
    <>
      <span aria-hidden>{text}</span>
      <span className="sr-only">{text.replace(/ [–→] /g, " to ")}</span>
    </>
  );
}
