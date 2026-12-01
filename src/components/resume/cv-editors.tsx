"use client";

import { useRef, useState } from "react";
import { ImagePlus, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/primitives";

const PHOTO_W = 400;
const PHOTO_H = 500;

/** Crops to a 4:5 portrait (keeping the head) and compresses, so documents stay small. */
async function preparePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.max(PHOTO_W / bitmap.width, PHOTO_H / bitmap.height);
  const w = PHOTO_W / scale;
  const h = PHOTO_H / scale;
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_W;
  canvas.height = PHOTO_H;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("Could not process the image");
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, PHOTO_W, PHOTO_H);
  g.drawImage(bitmap, (bitmap.width - w) / 2, (bitmap.height - h) * 0.25, w, h, 0, 0, PHOTO_W, PHOTO_H);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function PhotoInput({ value, onChange }: { value?: string; onChange: (photo: string | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="flex items-center gap-3">
      <div className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-2">
        {value ? (
          <img src={value} alt="Your photo" className="h-full w-full object-cover" />
        ) : (
          <UserRound className="h-6 w-6 text-fg-subtle" />
        )}
      </div>
      <div className="space-y-1">
        <div className="flex gap-2">
          <Button size="sm" onClick={() => input.current?.click()} loading={busy}>
            {!busy && <ImagePlus className="h-4 w-4" />} {value ? "Change photo" : "Upload photo"}
          </Button>
          {value && (
            <Button size="sm" variant="ghost" onClick={() => onChange(undefined)}>
              <Trash2 className="h-4 w-4" /> Remove
            </Button>
          )}
        </div>
        <p className="text-[11px] text-fg-subtle">A professional head-and-shoulders photo. It is cropped to passport shape and stays on this computer.</p>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          aria-label="Photo file"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            try {
              onChange(await preparePhoto(file));
            } catch {
              toast.error("Could not read that image. Try a JPG or PNG.");
            } finally {
              setBusy(false);
            }
          }}
        />
      </div>
    </div>
  );
}

const DETAIL_PRESETS = [
  "Date of Birth", "Nationality", "Father's Name", "Mother's Name", "Gender", "Marital Status", "Religion", "NID Number",
  "Blood Group", "Passport Number", "Present Address", "Permanent Address",
];

/** "Label: value" rows for the Personal Details section of a CV. */
export function DetailsEditor({ items, onChange }: { items: string[]; onChange: (items: string[]) => void }) {
  const split = (item: string) => {
    const i = item.indexOf(":");
    return i >= 0 ? [item.slice(0, i), item.slice(i + 1).replace(/^ /, "")] : [item, ""];
  };
  const set = (index: number, label: string, value: string) => onChange(items.map((x, j) => (j === index ? `${label}: ${value}` : x)));
  const unused = DETAIL_PRESETS.filter((p) => !items.some((i) => split(i)[0].toLowerCase() === p.toLowerCase()));

  return (
    <div className="space-y-2">
      {items.map((item, i) => {
        const [label, value] = split(item);
        return (
          <div key={i} className="flex items-center gap-1.5">
            <Input value={label} onChange={(e) => set(i, e.target.value, value)} className="w-36 shrink-0" aria-label="Detail name" />
            <Input value={value} onChange={(e) => set(i, label, e.target.value)} aria-label={label || "Detail value"} placeholder="Value" />
            <button
              type="button"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-fg-subtle hover:bg-danger/10 hover:text-danger"
              aria-label="Remove detail"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-1">
        {[...unused, "Other"].map((p) => (
          <Button key={p} size="xs" variant="ghost" onClick={() => onChange([...items, `${p === "Other" ? "" : p}: `])}>
            <Plus className="h-3.5 w-3.5" /> {p}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function ReferencesEditor({ items, onChange }: { items: string[]; onChange: (items: string[]) => void }) {
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-1.5">
          <Textarea
            rows={4}
            value={item}
            onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
            placeholder={"**Name**\nDesignation, Organization\nEmail: …\nPhone: …"}
            aria-label={`Reference ${i + 1}`}
            className="text-sm"
          />
          <button
            type="button"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-fg-subtle hover:bg-danger/10 hover:text-danger"
            aria-label="Remove reference"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <div className="flex flex-wrap gap-1">
        <Button size="xs" variant="ghost" onClick={() => onChange([...items, ""])}>
          <Plus className="h-3.5 w-3.5" /> Add reference
        </Button>
        {items.length === 0 && (
          <Button size="xs" variant="ghost" onClick={() => onChange(["Available on request."])}>
            <Plus className="h-3.5 w-3.5" /> “Available on request”
          </Button>
        )}
      </div>
    </div>
  );
}
