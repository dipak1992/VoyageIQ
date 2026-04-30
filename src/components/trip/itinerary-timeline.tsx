"use client";

import { useState, useRef, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ItineraryDay, ItineraryItem } from "@/types/trip";
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  DollarSign,
  GripVertical,
  Lightbulb,
  Lock,
  MapPin,
  Moon,
  Pencil,
  Save,
  Sparkles,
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
import Link from "next/link";

interface ItineraryTimelineProps {
  days: ItineraryDay[];
  tripId?: string | null;
  editable?: boolean;
  isPro?: boolean;
  onDaysChange?: (days: ItineraryDay[]) => void;
}

const FREE_VISIBLE_DAYS = 2; // Free users see Day 1-2 fully

const typeConfig: Record<string, { icon: typeof Clock; color: string; bg: string }> = {
  activity: { icon: Camera, color: "text-blue-600", bg: "bg-blue-100 border-blue-200" },
  meal: { icon: Utensils, color: "text-orange-600", bg: "bg-orange-100 border-orange-200" },
  transport: { icon: Bus, color: "text-purple-600", bg: "bg-purple-100 border-purple-200" },
  rest: { icon: Bed, color: "text-green-600", bg: "bg-green-100 border-green-200" },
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
  morning: { icon: Sunrise, label: "Morning", color: "text-amber-600", bg: "bg-amber-50" },
  afternoon: { icon: Sun, label: "Afternoon", color: "text-sky-600", bg: "bg-sky-50" },
  evening: { icon: Moon, label: "Evening", color: "text-indigo-600", bg: "bg-indigo-50" },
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
  const [cost, setCost] = useState(item.estimatedCost);
  const [duration, setDuration] = useState(item.duration);
  const [location, setLocation] = useState(item.location || "");
  const [tip, setTip] = useState(item.tip || "");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b p-4">
          <h3 className="font-semibold text-slate-900">Edit Activity</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
          <div>
            <label className="text-xs font-medium text-slate-500">Title</label>
            <input
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Description</label>
            <textarea
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-500">Time</label>
              <input
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">Duration (min)</label>
              <input
                type="number"
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-500">Cost ($)</label>
              <input
                type="number"
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={cost}
                onChange={(e) => setCost(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">Location</label>
              <input
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Tip</label>
            <input
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={tip}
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
              onSave({ title, description, timeSlot, estimatedCost: cost, duration, location: location || undefined, tip: tip || undefined });
              onClose();
            }}
          >
            <Save className="mr-1.5 h-4 w-4" />
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ────────────────────────────────────

export function ItineraryTimeline({ days, tripId, editable = false, isPro = false, onDaysChange }: ItineraryTimelineProps) {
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

  const saveReorder = useCallback(async (dayId: string, itemIds: string[]) => {
    if (!tripId) return;
    await fetch(`/api/trip/${tripId}/itinerary`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reorder", dayId, itemIds }),
    });
  }, [tripId]);

  const saveItemUpdate = useCallback(async (itemId: string, data: Partial<ItineraryItem>) => {
    if (!tripId) return;
    await fetch(`/api/trip/${tripId}/itinerary`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update", itemId, data }),
    });
  }, [tripId]);

  const saveItemDelete = useCallback(async (itemId: string) => {
    if (!tripId) return;
    await fetch(`/api/trip/${tripId}/itinerary`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", itemId }),
    });
  }, [tripId]);

  const saveDayNote = useCallback(async (dayId: string, note: string) => {
    if (!tripId) return;
    await fetch(`/api/trip/${tripId}/itinerary`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_day", dayId, data: { note } }),
    });
  }, [tripId]);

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
    const dayItems = [...newDays[from.dayIdx].items];
    const [movedItem] = dayItems.splice(from.itemIdx, 1);
    dayItems.splice(to.itemIdx, 0, movedItem);

    // Update orderIndex
    dayItems.forEach((item, i) => (item.orderIndex = i));
    newDays[from.dayIdx] = { ...newDays[from.dayIdx], items: dayItems };
    onDaysChange(newDays);

    // Persist to DB
    const day = newDays[from.dayIdx];
    const itemIds = dayItems.map((item) => item.id).filter(Boolean) as string[];
    if (day.id && itemIds.length > 0) {
      setSaving(true);
      await saveReorder(day.id, itemIds);
      setSaving(false);
    }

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
    onDaysChange(newDays);

    if (item.id) {
      setSaving(true);
      await saveItemUpdate(item.id, updates);
      setSaving(false);
    }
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
    onDaysChange(newDays);

    if (item.id) {
      setSaving(true);
      await saveItemDelete(item.id);
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <button onClick={expandAll} className="text-xs text-blue-600 hover:underline">Expand all</button>
          <span className="text-xs text-slate-300">|</span>
          <button onClick={collapseAll} className="text-xs text-blue-600 hover:underline">Collapse all</button>
        </div>
        {editable && tripId && (
          <div className="flex items-center gap-2">
            {saving && <span className="text-xs text-slate-400">Saving...</span>}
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

      {days.map((day, dayIdx) => {
        const isExpanded = expandedDays.has(day.dayNumber);
        const dayTotal = day.items.reduce((sum, item) => sum + (item.estimatedCost || 0), 0);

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

        const isLocked = !isPro && day.dayNumber > FREE_VISIBLE_DAYS;

        return (
          <Card key={day.dayNumber} className={`overflow-hidden transition-shadow ${isExpanded ? "shadow-md" : ""} ${isLocked ? "relative" : ""}`}>
            {/* Day Header */}
            <button
              onClick={() => !isLocked && toggleDay(day.dayNumber)}
              className={`flex w-full items-center gap-4 p-4 text-left transition-colors ${isLocked ? "cursor-default" : "hover:bg-slate-50"}`}
            >
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm ${isLocked ? "bg-slate-400" : "bg-gradient-to-br from-blue-600 to-violet-600"}`}>
                {isLocked ? <Lock className="h-4 w-4" /> : day.dayNumber}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-slate-900 truncate">{day.theme}</h3>
                <p className="text-sm text-muted-foreground truncate">{day.summary}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden sm:flex items-center gap-1.5">
                  <Badge variant="outline" className="text-xs">
                    {day.items.length} activities
                  </Badge>
                  {dayTotal > 0 && (
                    <Badge variant="outline" className="text-xs text-emerald-700 border-emerald-200 bg-emerald-50">
                      ${dayTotal}
                    </Badge>
                  )}
                </div>
                {isExpanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
              </div>
            </button>

            {/* Locked day paywall */}
            {isLocked && (
              <div className="px-4 pb-4">
                <div className="rounded-xl bg-gradient-to-r from-violet-50 to-pink-50 border border-violet-200 p-5">
                  <div className="text-center mb-3">
                    <Crown className="mx-auto mb-2 h-6 w-6 text-violet-500" />
                    <p className="font-semibold text-slate-900 text-sm">Day {day.dayNumber} — {day.theme}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{day.items.length} activities · ${day.items.reduce((s, it) => s + (it.estimatedCost || 0), 0)} estimated</p>
                  </div>
                  <div className="space-y-1.5 mb-4">
                    {day.items.slice(0, 3).map((item, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm text-slate-400">
                        <Lock className="h-3 w-3 shrink-0" />
                        <span className="blur-[2px]">{item.title}</span>
                      </div>
                    ))}
                    {day.items.length > 3 && (
                      <p className="text-xs text-slate-400 pl-5">+{day.items.length - 3} more activities</p>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                    <Link href="/pricing?checkout=per_trip&unlock=trip">
                      <Button size="sm" variant="outline" className="border-violet-300 text-violet-700 hover:bg-violet-50">
                        Unlock This Trip — $4.99
                      </Button>
                    </Link>
                    <Link href="/pricing?checkout=pro_monthly&unlock=trip">
                      <Button size="sm" className="bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700">
                        <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                        Go Pro — Unlimited
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Expanded content */}
            {isExpanded && !isLocked && (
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

                        <div className="relative ml-5 border-l-2 border-slate-200 pl-5 space-y-3">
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

                                <div className={`rounded-xl border p-3 transition-colors hover:bg-slate-50 ${editMode ? "border-dashed border-blue-300" : ""}`}>
                                  {/* Edit controls */}
                                  {editMode && (
                                    <div className="flex items-center gap-1 mb-2">
                                      <GripVertical className="h-4 w-4 text-slate-300" />
                                      <span className="text-xs text-slate-400 flex-1">Drag to reorder</span>
                                      <button
                                        onClick={(e) => { e.stopPropagation(); setEditingItem({ dayIdx, itemIdx: globalIdx }); }}
                                        className="p-1 rounded hover:bg-blue-100 text-blue-500"
                                        title="Edit"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleItemDelete(dayIdx, globalIdx); }}
                                        className="p-1 rounded hover:bg-red-100 text-red-500"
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
                                    {item.estimatedCost > 0 && (
                                      <div className="ml-auto flex items-center gap-0.5 text-xs font-semibold text-emerald-700">
                                        <DollarSign className="h-3 w-3" />
                                        {item.estimatedCost}
                                      </div>
                                    )}
                                  </div>

                                  <h4 className="font-semibold text-slate-900 text-sm">{item.title}</h4>
                                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{item.description}</p>

                                  {item.location && (
                                    <a
                                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="mt-1.5 inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 hover:underline transition-colors"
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

                {dayTotal > 0 && (
                  <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 border border-slate-100 px-4 py-2.5">
                    <span className="text-xs font-medium text-slate-500">Day {day.dayNumber} estimated cost</span>
                    <span className="text-sm font-bold text-slate-900">${dayTotal.toLocaleString()}</span>
                  </div>
                )}

                {/* Inline Day Note */}
                <div className="mt-3">
                  {editingNoteDay === day.dayNumber ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <div className="flex items-center gap-1.5 mb-2">
                        <NotebookPen className="h-3.5 w-3.5 text-amber-600" />
                        <span className="text-xs font-semibold text-amber-700">Day note</span>
                      </div>
                      <textarea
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
                            onDaysChange(newDays);
                            setSaving(true);
                            await saveDayNote(day.id, note);
                            setSaving(false);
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
                      <NotebookPen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span className="text-xs text-amber-800 leading-relaxed">{noteInputs[day.dayNumber]}</span>
                    </button>
                  ) : editable && tripId ? (
                    <button
                      onClick={() => setEditingNoteDay(day.dayNumber)}
                      className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-600 transition-colors"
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
