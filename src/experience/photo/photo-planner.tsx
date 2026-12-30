"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ImageUp, X } from "lucide-react";
import { Button, IconButton } from "../ui/button";
import { Check } from "../ui/choice";
import { Notice } from "../ui/feedback";
import { focusSoon } from "../ui/focus";
import { TextField } from "../ui/field";

export interface PhotoGuess {
  country: string;
  city: string;
  sure: boolean;
  others: { country: string; city: string }[];
}
export type PhotoResult = { ok: true; guess: PhotoGuess } | { ok: false; reason: "unclear" | "timeout" | "unavailable" };
const why = {
  unclear: "We couldn’t tell where this is.",
  timeout: "It took too long, so we stopped.",
  unavailable: "Photo matching isn’t available right now.",
};

/** Pick, preview, then send. Nothing leaves the device until "Find this place". A guess is never shown as a fact. */
export function PhotoPlanner({
  onFind,
  onConfirm,
  countries,
  privacy,
  samples,
}: {
  onFind: (file: File, useLocation: boolean) => Promise<PhotoResult>;
  onConfirm: (place: { country: string; city: string }) => void;
  countries: string[];
  privacy: ReactNode;
  samples?: { label: string; load: () => Promise<File> }[];
}) {
  const [file, setFile] = useState<File>(),
    [url, setUrl] = useState<string>(),
    [gps, setGps] = useState(false),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState<PhotoResult>(),
    [error, setError] = useState<string>();
  const answer = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ country: "", city: "" }),
    [fix, setFix] = useState(false),
    input = useRef<HTMLInputElement>(null),
    run = useRef(0);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  const clear = () => {
    run.current++;
    setFile(undefined);
    setUrl(undefined);
    setResult(undefined);
    setFix(false);
    setBusy(false);
    setError(undefined);
  };
  const pick = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("Choose an image, like a JPG, PNG or WebP.");
    if (f.size > 10 * 1024 * 1024) return setError("That photo is over 10 MB. Choose a smaller one.");
    clear();
    setFile(f);
    setUrl(URL.createObjectURL(f));
  };
  async function find() {
    const id = ++run.current;
    setBusy(true);
    setResult(undefined);
    const r = await onFind(file!, gps).catch((): PhotoResult => ({ ok: false, reason: "unavailable" }));
    if (id !== run.current) return;
    setBusy(false);
    setResult(r);
    setFix(!r.ok);
    focusSoon(() => answer.current?.querySelector<HTMLElement>("[data-answer]"));
    setPlace(r.ok ? { country: r.guess.country, city: r.guess.city } : { country: "", city: "" });
  }
  const guess = result?.ok ? result.guess : undefined,
    valid = countries.some(c => c.toLowerCase() === place.country.trim().toLowerCase());
  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
      <div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-label="Choose a photo"
          onChange={e => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {!url ? (
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault();
              pick(e.dataTransfer.files[0]);
            }}
            className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-surface border-2 border-dashed border-line-strong bg-surface px-6 text-center transition-colors hover:border-sea hover:bg-sea-tint"
          >
            <ImageUp aria-hidden className="size-9 text-sea" />
            <span className="text-lg font-semibold">Choose a photo or screenshot</span>
            <span className="text-ink-2">Up to 10 MB. You’ll see it before anything is sent.</span>
          </button>
        ) : (
          <div className="relative overflow-hidden rounded-surface bg-sunk">
            {/* A local blob preview cannot use the image optimizer. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="The photo you chose" className="max-h-[60vh] w-full object-contain" />
            {!busy && (
              <IconButton
                label="Remove photo"
                onClick={clear}
                className="absolute right-2 top-2 bg-surface/95 shadow-lift hover:bg-surface"
              >
                <X />
              </IconButton>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 font-medium text-over">
            {error}
          </p>
        )}
        {!url && samples && (
          <div className="mt-4">
            <p className="st-small text-ink-3">Try a sample</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {samples.map(s => (
                <Button key={s.label} size="sm" kind="secondary" onClick={async () => pick(await s.load())}>
                  {s.label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div ref={answer}>
        {!result && (
          <section aria-label="Before you send">
            <h2 className="st-heading">Before you send it</h2>
            <div className="mt-2 text-ink-2">{privacy}</div>
            <div className="mt-3">
              <Check checked={gps} onChecked={setGps} hint="Only if the photo has one saved">
                Use the photo’s location
              </Check>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button disabled={!file} busy={busy ? "Looking at your photo" : undefined} onClick={find}>
                Find this place
              </Button>
              {busy && (
                <Button
                  kind="secondary"
                  onClick={() => {
                    run.current++;
                    setBusy(false);
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
            <p className="st-small mt-3 text-ink-3">Finding a place is free and doesn’t create a trip.</p>
          </section>
        )}
        {result && !result.ok && (
          <Notice
            tone="caution"
            title="No match for this photo"
            className="mb-6"
            action={
              <>
                <Button size="sm" onClick={find}>
                  Try again
                </Button>
                <Button size="sm" kind="secondary" onClick={() => input.current?.click()}>
                  Choose another photo
                </Button>
              </>
            }
          >
            {why[result.reason]} You can enter the place yourself below.
          </Notice>
        )}
        {guess && !fix && (
          <section aria-label="Our guess" data-answer="">
            <p className="font-medium text-ink-2">{guess.sure ? "This looks like" : "We’re not sure, but this could be"}</p>
            <h2 className="st-display mt-1">{guess.city}</h2>
            <p className="st-lead">{guess.country}</p>
            <p className="mt-3 text-ink-2">This is a guess from the picture. Please check it.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button onClick={() => onConfirm(place)}>Yes, use {guess.city}</Button>
              <Button
                kind="secondary"
                onClick={() => {
                  setFix(true);
                  focusSoon(() => answer.current?.querySelector("input"));
                }}
              >
                Somewhere else
              </Button>
            </div>
            {guess.others.length > 0 && (
              <div className="mt-6">
                <h3 className="font-semibold">It might also be</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {guess.others.map(o => (
                    <li key={o.city}>
                      <Button size="sm" kind="secondary" onClick={() => onConfirm(o)}>
                        {o.city}, {o.country}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
        {fix && (
          <form
            className="space-y-4"
            onSubmit={e => {
              e.preventDefault();
              if (valid)
                onConfirm({
                  country: countries.find(c => c.toLowerCase() === place.country.trim().toLowerCase())!,
                  city: place.city.trim(),
                });
            }}
          >
            <h2 data-answer={guess ? undefined : ""} className="st-heading">
              Where is it?
            </h2>
            <TextField
              label="Country"
              list="photo-countries"
              autoComplete="off"
              value={place.country}
              onChange={e => setPlace({ ...place, country: e.target.value })}
              error={place.country && !valid ? "Choose a country from the list" : undefined}
            />
            <datalist id="photo-countries">
              {countries.map(c => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <TextField label="City or region" optional value={place.city} onChange={e => setPlace({ ...place, city: e.target.value })} />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={!valid}>
                Use this place
              </Button>
              {guess && (
                <Button
                  kind="secondary"
                  onClick={() => {
                    setFix(false);
                    setPlace({ country: guess.country, city: guess.city });
                  }}
                >
                  Go back
                </Button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
