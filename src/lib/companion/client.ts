import type { ImageAnalysis } from "../snap/analysis";
import { photoForm } from "../snap/image-utils";
import type { TripInputData } from "@/types/trip";
import type {
  Capabilities,
  Confirmation,
  FixRequest,
  MayaAnswer,
  MayaRequest,
  Proposal,
  Receipt,
  Workspace,
} from "./contracts";

export const interpretationDisclosure =
  "Send just this question to OpenAI to identify what you are asking? Leave private details out. Your saved itinerary and history stay in SnapTrip. You can continue without sharing.";
export const recognitionDisclosure =
  "Share this photo or public link for temporary recognition? Crop out private details first. This does not save the original.";
// Instantiate per signed-in view. Dispose when changing accounts or leaving the screen.
// No persistence of questions, results, locations or uploads in browser storage.
export class Companion {
  private controller = new AbortController();
  private preview?: string;
  private file?: File;
  private async send<T>(path: string, body?: unknown): Promise<T> {
    const { signal } = this.controller;
    const response = await fetch("/api/" + path, {
      cache: "no-store",
      signal,
      credentials: "same-origin",
      ...(body === undefined
        ? {}
        : {
            method: "POST",
            ...(body instanceof FormData
              ? { body }
              : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
          }),
    });
    const data = await response.json();
    signal.throwIfAborted();
    if (!response.ok) throw Object.assign(new Error(data.error ?? "Try again."), { status: response.status });
    return data;
  }
  capabilities() {
    return this.send<Capabilities>("companion");
  }
  open(tripId: string, date?: string) {
    return this.send<Workspace>("companion", { action: "open", tripId, date });
  }
  ask(request: MayaRequest) {
    return this.send<{ reply: string; answer: MayaAnswer; maya: { used: number; limit: number | null } }>(
      "chat",
      request,
    );
  }
  previewDay(request: FixRequest) {
    return this.send<Proposal>("companion", { action: "preview", request });
  }
  confirm(body: Confirmation) {
    return this.send<Receipt>("companion", body);
  }
  select(file: File) {
    this.reset();
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024)
      throw Error("Choose a JPEG, PNG or WebP under 10 MB.");
    this.file = file;
    return (this.preview = URL.createObjectURL(file));
  }
  reset() {
    this.controller.abort();
    this.controller = new AbortController();
    if (this.preview) URL.revokeObjectURL(this.preview);
    this.preview = undefined;
    this.file = undefined;
  }
  async recognize(consent: boolean, publicLink?: string) {
    if (!consent)
      throw Error(
        "Confirm temporary processing before sharing a photo or public link with recognition services.",
      );
    const { signal } = this.controller;
    if (!this.file && !publicLink) throw Error("Select an image or public travel link.");
    const input = publicLink ? { url: publicLink } : (await photoForm(this.file!, null)).formData;
    signal.throwIfAborted();
    const { analysis } = await this.send<{ analysis: ImageAnalysis }>(
      publicLink ? "trip/from-url" : "trip/from-image",
      input,
    );
    return analysis;
  }
  // Reuse the same operationId after a lost response. Save can safely be retried independently.
  async generate(
    input: TripInputData,
    city: string,
    country: string,
    operationId: string,
    confirmCredit: boolean,
  ) {
    if (!city.trim() || !country.trim() || !operationId) throw Error("Confirm a city and country first.");
    const selected = {
      ...input,
      specificDestination: city.trim(),
      destinationCountry: country.trim(),
      details: { ...input.details, destinations: [city.trim()] },
    };
    const result = await this.send<{ id: string }>("trip/generate", {
      input: selected,
      operationId,
      confirmCredit,
    });
    await this.keep(result.id);
    return result.id;
  }
  keep(tripId: string) {
    return this.send<{ saved: true }>("trip/save", { tripId, keep: true });
  }
}
