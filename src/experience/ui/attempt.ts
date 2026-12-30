/** Runs a save. Resolves to an error message, or null when it worked. A dropped connection is a message, never a stuck button. */
export async function attempt(run: () => Promise<string | null | void> | string | null | void): Promise<string | null> {
  try {
    return (await run()) ?? null;
  } catch {
    return "We couldn’t reach SnapTrip. Check your connection and try again.";
  }
}
