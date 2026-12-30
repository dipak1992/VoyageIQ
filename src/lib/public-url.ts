// Public discovery only. Session, checkout and share URLs use their own configuration.
export const PUBLIC_ORIGIN = "https://www.snaptripai.com";
export function publicUrl(path: string) {
  return new URL(path, PUBLIC_ORIGIN).href;
}
