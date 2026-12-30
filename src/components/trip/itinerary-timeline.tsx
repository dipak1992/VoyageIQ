"use client";
import { ModalDialog } from "@/components/ui/modal-dialog";

import { useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ItineraryDay, ItineraryItem } from "@/types/trip";
import {
  ChevronDown,
  ChevronUp,
  Clock,
  GripVertical,
  Lightbulb,
  MapPin,
  Moon,
  Pencil,
  Save,
  Sunrise,
  Sun,
  Trash2,
  Utensils,
  Camera,
  Bus,
  Bed,
  X,
  NotebookPen,
  ExternalLink,
} from "lucide-react";

interface ItineraryTimelineProps {
  days: ItineraryDay[];
  tripId?: string | null;
  editable?: boolean;
  onDaysChange?: (days: ItineraryDay[], noteOnly:boolean) => void;
}


const typeConfig: Record<string, { icon: typeof Clock; color: string; bg: string }> = {
  activity: { icon: Camera, color: "text-blue-800", bg: "bg-blue-100 border-blue-200" },
  meal: { icon: Utensils, color: "text-orange-800", bg: "bg-orange-100 border-orange-200" },
  transport: { icon: Bus, color: "text-purple-600", bg: "bg-purple-100 border-purple-200" },
  rest: { icon: Bed, color: "text-green-800", bg: "bg-green-100 border-green-200" },
};

function getTimeOfDay(timeSlot: string): "morning" | "afternoon" | "evening" {
  const hour = parseInt(timeSlot);
  if (isNaN(hour)) {
    const lower = timeSlot.toLowerCase();
    if (lower.includes("morning") || lower.includes("breakfast")) return "morning";
    if (lower.includes("evening") || lower.includes("dinner") || lower.includes("night")) return "evening";
    return "afternoon";
  }
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

const timeOfDayConfig = {
  morning: { icon: Sunrise, label: "Morning", color: "text-amber-800", bg: "bg-amber-50" },
  afternoon: { icon: Sun, label: "Afternoon", color: "text-sky-800", bg: "bg-sky-50" },
  evening: { icon: Moon, label: "Evening", color: "text-indigo-800", bg: "bg-indigo-50" },
};

// ─── Edit Modal ────────────────────────────────────────

function EditItemModal({
  item,
  onSave,
  onClose,
}: {
  item: ItineraryItem;
  onSave: (updated: Partial<ItineraryItem>) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description);
  const [timeSlot, setTimeSlot] = useState(item.timeSlot);
  const [duration, setDuration] = useState(item.duration);
  const [location, setLocation] = useState(item.location || "");
  const [tip, setTip] = useState(item.tip || "");

  return (
    <ModalDialog label="Edit Activity" onDismiss={onClose}>
      <div className="w-full rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b p-4">
          <h3 className="font-semibold text-ink">Edit Activity</h3>
          <button aria-label="Close activity editor" onClick={onClose} className="text-ink-2 hover:text-ink-2">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
          <div>
            <label className="text-xs font-medium text-ink-2" htmlFor="activity-title">Title</label>
            <input
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              id="activity-title" value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-ink-2" htmlFor="activity-description">Description</label>
            <textarea
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              id="activity-description" value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-ink-2" htmlFor="activity-timeSlot">Time</label>
              <input
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                id="activity-timeSlot" value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-ink-2" htmlFor="activity-duration">Duration (min)</label>
              <input
                type="number"
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                id="activity-duration" value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-ink-2" htmlFor="activity-location">Location</label>
              <input
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                id="activity-location" value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-ink-2" htmlFor="activity-tip">Tip</label>
            <input
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              id="activity-tip" value={tip}
              onChange={(e) => setTip(e.target.value)}
            />
          </div>
        </div>
        <div className="flex gap-2 border-t p-4">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            onClick={() => {
              onSave({ title, description, timeSlot, duration, location, tip });
              onClose();
            }}
          >
            <Save className="mr-1.5 h-4 w-4" />
            Save
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}

// ─── Main Component ────────────────────────────────────

export function ItineraryTimeline({ days, tripId, editable = false, onDaysChange }: ItineraryTimelineProps) {
  const [expandedDays, setExpandedDays] = useState<Set<number>>(new Set([1]));
  const [editMode, setEditMode] = useState(false);
  const [editingItem, setEditingItem] = useState<{ dayIdx: number; itemIdx: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [noteInputs, setNoteInputs] = useState<Record<number, string>>(() =>
    Object.fromEntries(days.map((d) => [d.dayNumber, d.note ?? ""]))
  );
  const [editingNoteDay, setEditingNoteDay] = useState<number | null>(null);
  const dragItem = useRef<{ dayIdx: number; itemIdx: number } | null>(null);
  const dragOverItem = useRef<{ dayIdx: number; itemIdx: number } | null>(null);

  const toggleDay = (dayNumber: number) => {
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(dayNumber)) next.delete(dayNumber);
      else next.add(dayNumber);
      return next;
    });
  };

  const expandAll = () => setExpandedDays(new Set(days.map((d) => d.dayNumber)));
  const collapseAll = () => setExpandedDays(new Set());

  // ─── API helpers ─────────────────────────────────────

  const [saveError, setSaveError] = useState("");
  async function persist(change: object, updated: ItineraryDay[]) {
    if (!tripId || !onDaysChange || saving) return false;
    setSaving(true);
    setSaveError("");
    try {
      const response = await fetch(`/api/trip/${tripId}/itinerary`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      if (!response.ok) throw Error();
      onDaysChange(updated, "action" in change && change.action==="update_day");
      return true;
    } catch {
      setSaveError("Could not save this change. Reload the trip and check your access before retrying.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  // ─── Drag and drop ──────────────────────────────────

  const handleDragStart = (dayIdx: number, itemIdx: number) => {
    dragItem.current = { dayIdx, itemIdx };
  };

  const handleDragEnter = (dayIdx: number, itemIdx: number) => {
    dragOverItem.current = { dayIdx, itemIdx };
  };

  const handleDragEnd = async () => {
    if (!dragItem.current || !dragOverItem.current || !onDaysChange) return;

    const from = dragItem.current;
    const to = dragOverItem.current;

    // Only support reorder within the same day for now
    if (from.dayIdx !== to.dayIdx) {
      dragItem.current = null;
      dragOverItem.current = null;
      return;
    }

    const newDays = [...days];
    const dayItems = newDays[from.dayIdx].items.map(item => ({ ...item }));
    const [movedItem] = dayItems.splice(from.itemIdx, 1);
    dayItems.splice(to.itemIdx, 0, movedItem);

    // Update orderIndex
    dayItems.forEach((item, i) => (item.orderIndex = i));
    newDays[from.dayIdx] = { ...newDays[from.dayIdx], items: dayItems };
    const day = newDays[from.dayIdx];
    await persist({ action: "reorder", dayId: day.id, itemIds: dayItems.map(it => it.id) }, newDays);

    dragItem.current = null;
    dragOverItem.current = null;
  };

  // ─── Item edit ──────────────────────────────────────

  const handleItemUpdate = async (dayIdx: number, itemIdx: number, updates: Partial<ItineraryItem>) => {
    if (!onDaysChange) return;
    const newDays = [...days];
    const item = { ...newDays[dayIdx].items[itemIdx], ...updates };
    newDays[dayIdx] = {
      ...newDays[dayIdx],
      items: newDays[dayIdx].items.map((it, i) => (i === itemIdx ? item : it)),
    };
    await persist({ action: "update", itemId: item.id, data: updates }, newDays);
  };

  // ─── Item delete ────────────────────────────────────

  const handleItemDelete = async (dayIdx: number, itemIdx: number) => {
    if (!onDaysChange) return;
    const item = days[dayIdx].items[itemIdx];
    const newDays = [...days];
    newDays[dayIdx] = {
      ...newDays[dayIdx],
      items: newDays[dayIdx].items.filter((_, i) => i !== itemIdx),
    };
    await persist({ action: "delete", itemId: item.id }, newDays);
  };

  return (
    <div className="space-y-3">
      {saveError && <p role="alert" className="text-sm text-red-800">{saveError}</p>}
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button onClick={expandAll} className="text-xs text-blue-800 hover:underline">Expand all</button>
          <span className="text-xs text-ink-2">|</span>
          <button onClick={collapseAll} className="text-xs text-blue-800 hover:underline">Collapse all</button>
        </div>
        {editable && tripId && (
          <div className="flex items-center gap-2">
            {saving && <span className="text-xs text-ink-2">Saving...</span>}
            <Button
              variant={editMode ? "default" : "outline"}
              size="sm"
              onClick={() => setEditMode(!editMode)}
              className="text-xs"
            >
              <Pencil className="mr-1.5 h-3 w-3" />
              {editMode ? "Done Editing" : "Edit Itinerary"}
            </Button>
          </div>
        )}
      </div>

      <fieldset disabled={saving} className="min-w-0 space-y-3">
      {days.map((day, dayIdx) => {
        const isExpanded = expandedDays.has(day.dayNumber);

        // Group items by time of day — but keep flat list for drag in edit mode
        const groups: Record<string, { item: ItineraryItem; globalIdx: number }[]> = {
          morning: [],
          afternoon: [],
          evening: [],
        };
        day.items.forEach((item, idx) => {
          const tod = getTimeOfDay(item.timeSlot);
          groups[tod].push({ item, globalIdx: idx });
        });


        return (
          <Card key={day.dayNumber} className={`overflow-hidden transition-shadow ${isExpanded ? "shadow-md" : ""}`}>
            {/* Day Header */}
            <button
              aria-expanded={isExpanded}
              onClick={() => toggleDay(day.dayNumber)}
              className={`flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-paper`}
            >
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm bg-gradient-to-br from-blue-600 to-violet-600`}>
                {day.dayNumber}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-ink truncate">{day.theme}</h3>
                <p className="text-sm text-muted-foreground truncate">{day.summary}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden sm:flex items-center gap-1.5">
                  <Badge variant="outline" className="text-xs">
                    {day.items.length} activities
                  </Badge>
                </div>
                {isExpanded ? <ChevronUp className="h-4 w-4 text-ink-2" /> : <ChevronDown className="h-4 w-4 text-ink-2" />}
              </div>
            </button>

            {isExpanded && (
              <CardContent className="pt-0 pb-5 px-4 sm:px-6">
                <div className="space-y-4">
                  {(["morning", "afternoon", "evening"] as const).map((tod) => {
                    const entries = groups[tod];
                    if (entries.length === 0) return null;
                    const config = timeOfDayConfig[tod];
                    const TodIcon = config.icon;

                    return (
                      <div key={tod}>
                        <div className={`flex items-center gap-2 mb-2 px-3 py-1.5 rounded-lg ${config.bg}`}>
                          <TodIcon className={`h-3.5 w-3.5 ${config.color}`} />
                          <span className={`text-xs font-semibold uppercase tracking-wider ${config.color}`}>
                            {config.label}
                          </span>
                        </div>

                        <div className="relative ml-5 border-l-2 border-line pl-5 space-y-3">
                          {entries.map(({ item, globalIdx }) => {
                            const tc = typeConfig[item.type] || typeConfig.activity;
                            const Icon = tc.icon;

                            return (
                              <div
                                key={item.id || globalIdx}
                                className={`relative group ${editMode ? "cursor-grab active:cursor-grabbing" : ""}`}
                                draggable={editMode}
                                onDragStart={() => handleDragStart(dayIdx, globalIdx)}
                                onDragEnter={() => handleDragEnter(dayIdx, globalIdx)}
                                onDragEnd={handleDragEnd}
                                onDragOver={(e) => e.preventDefault()}
                              >
                                {/* Timeline dot */}
                                <div className={`absolute -left-[27px] top-2.5 h-3 w-3 rounded-full border-2 border-white ${tc.bg} ring-1 ring-slate-200`} />

                                <div className={`rounded-xl border p-3 transition-colors hover:bg-paper ${editMode ? "border-dashed border-blue-300" : ""}`}>
                                  {/* Edit controls */}
                                  {editMode && (
                                    <div className="flex flex-wrap items-center gap-1 mb-2">
                                      <GripVertical className="h-4 w-4 text-slate-300" />
                                      {[-1,1].map(offset=><button key={offset} type="button"
                                        aria-label={"Move "+item.title+(offset<0?" up":" down")}
                                        className="min-h-11 min-w-11 text-sea disabled:opacity-50"
                                        disabled={saving || globalIdx+offset<0 || globalIdx+offset>=day.items.length}
                                        onClick={()=>{handleDragStart(dayIdx,globalIdx);handleDragEnter(dayIdx,globalIdx+offset);void handleDragEnd();}}>
                                        {offset<0?"Up":"Down"}
                                      </button>)}
                                      <button
                                        onClick={(e) => { e.stopPropagation(); setEditingItem({ dayIdx, itemIdx: globalIdx }); }}
                                        className="grid size-11 place-items-center rounded hover:bg-blue-100 text-blue-500"
                                        title="Edit"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleItemDelete(dayIdx, globalIdx); }}
                                        className="grid size-11 place-items-center rounded hover:bg-red-100 text-red-500"
                                        title="Delete"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  )}

                                  {/* Top row */}
                                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                    <div className={`flex items-center gap-1 ${tc.color}`}>
                                      <Icon className="h-3.5 w-3.5" />
                                      <span className="text-xs font-medium capitalize">{item.type}</span>
                                    </div>
                                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                      <Clock className="h-3 w-3" />
                                      {item.timeSlot}
                                    </div>
                                    {item.duration > 0 && (
                                      <span className="text-xs text-muted-foreground">· {item.duration} min</span>
                                    )}
                                  </div>

                                  <h4 className="font-semibold text-ink text-sm">{item.title}</h4>
                                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{item.description}</p>

                                  {item.location && (
                                    <a
                                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="mt-1.5 inline-flex items-center gap-1 text-xs text-blue-800 hover:text-blue-800 hover:underline transition-colors"
                                    >
                                      <MapPin className="h-3 w-3" />
                                      {item.location}
                                      <ExternalLink className="h-2.5 w-2.5 ml-0.5 opacity-70" />
                                    </a>
                                  )}

                                  {item.tip && (
                                    <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 border border-amber-100 p-2 text-xs text-amber-800">
                                      <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                                      <span>{item.tip}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>


                {/* Inline Day Note */}
                <div className="mt-3">
                  {editingNoteDay === day.dayNumber ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <div className="flex items-center gap-1.5 mb-2">
                        <NotebookPen className="h-3.5 w-3.5 text-amber-800" />
                        <span className="text-xs font-semibold text-amber-700">Day note</span>
                      </div>
                      <textarea
                        aria-label={`Day ${day.dayNumber} note`}
                        autoFocus
                        rows={2}
                        className="w-full resize-none rounded-md border border-amber-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                        placeholder="Add a note for this day — reminders, tips, reservations..."
                        value={noteInputs[day.dayNumber] ?? ""}
                        onChange={(e) => setNoteInputs((prev) => ({ ...prev, [day.dayNumber]: e.target.value }))}
                        onBlur={async () => {
                          setEditingNoteDay(null);
                          if (day.id && onDaysChange) {
                            const note = noteInputs[day.dayNumber] ?? "";
                            const newDays = days.map((d) =>
                              d.dayNumber === day.dayNumber ? { ...d, note } : d
                            );
                            if (!await persist({ action: "update_day", dayId: day.id, data: { note } }, newDays)) {
                              setNoteInputs(prev => ({ ...prev, [day.dayNumber]: day.note ?? "" }));
                            }
                          }
                        }}
                        onKeyDown={(e) => { if (e.key === "Escape") setEditingNoteDay(null); }}
                      />
                    </div>
                  ) : noteInputs[day.dayNumber] ? (
                    <button
                      onClick={() => editable && tripId && setEditingNoteDay(day.dayNumber)}
                      className={`flex w-full items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-left transition-colors ${editable && tripId ? "hover:bg-amber-100 cursor-pointer" : "cursor-default"}`}
                    >
                      <NotebookPen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-800" />
                      <span className="text-xs text-amber-800 leading-relaxed">{noteInputs[day.dayNumber]}</span>
                    </button>
                  ) : editable && tripId ? (
                    <button
                      onClick={() => setEditingNoteDay(day.dayNumber)}
                      className="flex items-center gap-1.5 text-xs text-ink-2 hover:text-amber-800 transition-colors"
                    >
                      <NotebookPen className="h-3.5 w-3.5" />
                      Add a note for this day
                    </button>
                  ) : null}
                </div>
              </CardContent>
            )}
          </Card>
        );
      })}

      </fieldset>
      {/* Edit modal */}
      {editingItem && (
        <EditItemModal
          item={days[editingItem.dayIdx].items[editingItem.itemIdx]}
          onSave={(updates) => handleItemUpdate(editingItem.dayIdx, editingItem.itemIdx, updates)}
          onClose={() => setEditingItem(null)}
        />
      )}
    </div>
  );
}
