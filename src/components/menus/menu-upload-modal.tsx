"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import {
  saveMenuAction,
  selectOrderMenuAction,
  updateMenuAction,
} from "@/lib/actions/menus";
import {
  isValidCurrency,
  type MenuDraftInput,
  type MenuView,
  type OcrMenuPage,
} from "@/lib/menu-types";
import { cn } from "@/lib/utils";
import {
  MAX_MENU_PHOTOS,
  prepareMenuPhoto,
  type PreparedMenuPhoto,
} from "@/components/menus/image-utils";

type Step = "select" | "scanning" | "review";

type EditableItem = {
  key: string;
  name: string;
  description: string;
  price: string;
};

type EditableSection = {
  key: string;
  title: string;
  items: EditableItem[];
};

type ReviewMenu = {
  name: string;
  restaurantName: string;
  currency: string;
  sections: EditableSection[];
};

const digitMap: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

function newKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function centsToInput(cents: number | null): string {
  if (cents == null) return "";
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

function parsePrice(raw: string): number | null | "invalid" {
  const normalized = raw
    .trim()
    .replace(/[٠-٩۰-۹]/g, (digit) => digitMap[digit] ?? digit)
    .replace(/,/g, ".");
  if (!normalized) return null;
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount < 0) return "invalid";
  const cents = Math.round(amount * 100);
  return cents > 100_000_000 ? "invalid" : cents;
}

function menuToReview(menu: MenuView): ReviewMenu {
  return {
    name: menu.name,
    restaurantName: menu.restaurantName ?? "",
    currency: menu.currency,
    sections:
      menu.sections.length > 0
        ? menu.sections.map((section) => ({
            key: newKey(),
            title: section.title,
            items: section.items.map((item) => ({
              key: newKey(),
              name: item.name,
              description: item.description ?? "",
              price: centsToInput(item.priceCents),
            })),
          }))
        : [
            {
              key: newKey(),
              title: "Menu",
              items: [
                { key: newKey(), name: "", description: "", price: "" },
              ],
            },
          ],
  };
}

function mergePages(
  pages: OcrMenuPage[],
  fallbackCurrency: string,
): ReviewMenu {
  const sectionsByTitle = new Map<string, EditableSection>();
  let name = "";
  let restaurantName = "";
  let currency = "";

  for (const page of pages) {
    if (!name && page.name) name = page.name;
    if (!restaurantName && page.restaurantName) {
      restaurantName = page.restaurantName;
    }
    if (!currency && page.currency) currency = page.currency;
    for (const section of page.sections) {
      const title = section.title.trim() || "Other";
      const key = title.toLocaleLowerCase();
      let target = sectionsByTitle.get(key);
      if (!target) {
        target = { key: newKey(), title, items: [] };
        sectionsByTitle.set(key, target);
      }
      for (const item of section.items) {
        target.items.push({
          key: newKey(),
          name: item.name,
          description: item.description ?? "",
          price: centsToInput(item.priceCents),
        });
      }
    }
  }

  if (sectionsByTitle.size === 0) {
    sectionsByTitle.set("menu", {
      key: newKey(),
      title: "Menu",
      items: [],
    });
  }

  return {
    name: name || "Scanned menu",
    restaurantName,
    currency: isValidCurrency(currency)
      ? currency
      : isValidCurrency(fallbackCurrency)
        ? fallbackCurrency
        : "USD",
    sections: Array.from(sectionsByTitle.values()),
  };
}

export function MenuUploadModal({
  open,
  onClose,
  circleId,
  defaultCurrency,
  editingMenu = null,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  circleId: string;
  defaultCurrency: string;
  editingMenu?: MenuView | null;
  onSaved: (menuId: string) => void;
}) {
  const [step, setStep] = useState<Step>("select");
  const [photos, setPhotos] = useState<PreparedMenuPhoto[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [scanProgress, setScanProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [review, setReview] = useState<ReviewMenu | null>(null);
  const [savedMenuId, setSavedMenuId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const editingMenuId = editingMenu?.id ?? null;
  const editingMenuRef = useRef<MenuView | null>(editingMenu);
  editingMenuRef.current = editingMenu;

  useEffect(() => {
    const editTarget = editingMenuRef.current;
    abortRef.current?.abort();
    abortRef.current = null;
    setStep(editTarget ? "review" : "select");
    setPhotos([]);
    setPreparing(false);
    setDragActive(false);
    setScanProgress(null);
    setReview(editTarget ? menuToReview(editTarget) : null);
    setSavedMenuId(editTarget?.id ?? null);
    setSaving(false);
    setError(null);
  }, [open, editingMenuId]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  async function addFiles(fileList: FileList | File[]) {
    if (preparing) return;
    setError(null);
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const remaining = MAX_MENU_PHOTOS - photos.length;
    if (remaining <= 0) {
      setError(`You can add up to ${MAX_MENU_PHOTOS} menu photos.`);
      return;
    }
    const accepted = incoming.slice(0, remaining);
    if (accepted.length < incoming.length) {
      setError(`You can add up to ${MAX_MENU_PHOTOS} menu photos.`);
    }

    setPreparing(true);
    const next = [...photos];
    let firstError: string | null = null;
    for (const file of accepted) {
      try {
        next.push(await prepareMenuPhoto(file));
      } catch (caught) {
        if (!firstError) {
          firstError =
            caught instanceof Error
              ? caught.message
              : "One of the photos could not be prepared.";
        }
      }
    }
    setPhotos(next);
    setPreparing(false);
    if (firstError) setError(firstError);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragActive(false);
    if (event.dataTransfer.files.length > 0) {
      void addFiles(event.dataTransfer.files);
    }
  }

  async function startScan() {
    if (photos.length === 0) {
      setError("Add at least one menu photo.");
      return;
    }
    setError(null);
    setSavedMenuId(null);
    setStep("scanning");
    setScanProgress({ current: 1, total: photos.length });
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const pages: OcrMenuPage[] = [];
      for (let index = 0; index < photos.length; index += 1) {
        setScanProgress({ current: index + 1, total: photos.length });
        const photo = photos[index];
        const response = await fetch("/api/menus/ocr", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            imageDataUrl: photo.dataUrl,
            pageNumber: index + 1,
            totalPages: photos.length,
          }),
          signal: controller.signal,
        });
        const data = (await response.json().catch(() => null)) as
          | { menu?: OcrMenuPage; error?: string }
          | null;
        if (!response.ok || !data?.menu) {
          throw new Error(
            data?.error ?? `Photo ${index + 1} could not be scanned.`,
          );
        }
        pages.push(data.menu);
      }

      if (controller.signal.aborted) return;
      const merged = mergePages(pages, defaultCurrency);
      const itemCount = merged.sections.reduce(
        (total, section) => total + section.items.length,
        0,
      );
      if (itemCount === 0) {
        throw new Error(
          "No menu items were found in these photos. Try clearer photos.",
        );
      }
      setReview(merged);
      setStep("review");
    } catch (caught) {
      if (controller.signal.aborted) {
        setStep("select");
        setError("Scan cancelled.");
      } else {
        setStep("select");
        setError(
          caught instanceof Error
            ? caught.message
            : "Menu scanning failed. Try again.",
        );
      }
    } finally {
      abortRef.current = null;
      setScanProgress(null);
    }
  }

  function cancelScan() {
    abortRef.current?.abort();
  }

  function updateSection(sectionKey: string, patch: Partial<EditableSection>) {
    setReview((current) =>
      current
        ? {
            ...current,
            sections: current.sections.map((section) =>
              section.key === sectionKey ? { ...section, ...patch } : section,
            ),
          }
        : current,
    );
  }

  function updateItem(
    sectionKey: string,
    itemKey: string,
    patch: Partial<EditableItem>,
  ) {
    setReview((current) =>
      current
        ? {
            ...current,
            sections: current.sections.map((section) =>
              section.key === sectionKey
                ? {
                    ...section,
                    items: section.items.map((item) =>
                      item.key === itemKey ? { ...item, ...patch } : item,
                    ),
                  }
                : section,
            ),
          }
        : current,
    );
  }

  function addSection() {
    setReview((current) =>
      current
        ? {
            ...current,
            sections: [
              ...current.sections,
              {
                key: newKey(),
                title: "New section",
                items: [
                  { key: newKey(), name: "", description: "", price: "" },
                ],
              },
            ],
          }
        : current,
    );
  }

  function removeSection(sectionKey: string) {
    setReview((current) =>
      current
        ? {
            ...current,
            sections: current.sections.filter(
              (section) => section.key !== sectionKey,
            ),
          }
        : current,
    );
  }

  function addItem(sectionKey: string) {
    setReview((current) =>
      current
        ? {
            ...current,
            sections: current.sections.map((section) =>
              section.key === sectionKey
                ? {
                    ...section,
                    items: [
                      ...section.items,
                      {
                        key: newKey(),
                        name: "",
                        description: "",
                        price: "",
                      },
                    ],
                  }
                : section,
            ),
          }
        : current,
    );
  }

  function removeItem(sectionKey: string, itemKey: string) {
    setReview((current) =>
      current
        ? {
            ...current,
            sections: current.sections.map((section) =>
              section.key === sectionKey
                ? {
                    ...section,
                    items: section.items.filter(
                      (item) => item.key !== itemKey,
                    ),
                  }
                : section,
            ),
          }
        : current,
    );
  }

  async function saveAndUse() {
    if (!review || saving) return;
    setError(null);

    const name = review.name.trim();
    if (!name) {
      setError("Enter a menu name.");
      return;
    }
    const currency = review.currency.trim().toUpperCase();
    if (!isValidCurrency(currency)) {
      setError("Enter a valid 3-letter currency code, like USD or EGP.");
      return;
    }

    const sections: MenuDraftInput["sections"] = [];
    for (const section of review.sections) {
      const items: MenuDraftInput["sections"][number]["items"] = [];
      for (const item of section.items) {
        const itemName = item.name.trim();
        const hasAnyValue = Boolean(
          itemName || item.description.trim() || item.price.trim(),
        );
        if (!hasAnyValue) continue;
        if (!itemName) {
          setError("Every item needs a name. Remove blank rows first.");
          return;
        }
        const priceCents = parsePrice(item.price);
        if (priceCents === "invalid") {
          setError(`Check the price for "${itemName}".`);
          return;
        }
        items.push({
          name: itemName,
          description: item.description.trim() || null,
          priceCents,
        });
      }
      if (items.length > 0) {
        sections.push({
          title: section.title.trim() || "Other",
          items,
        });
      }
    }

    if (sections.length === 0) {
      setError("Add at least one menu item before saving.");
      return;
    }

    setSaving(true);
    try {
      const menuInput: MenuDraftInput = {
        name,
        restaurantName: review.restaurantName.trim() || null,
        currency,
        sections,
      };

      if (editingMenu) {
        const updated = await updateMenuAction({
          menuId: editingMenu.id,
          circleId,
          menu: menuInput,
        });
        if (updated.error || !updated.menuId) {
          setError(updated.error ?? "Could not update the menu.");
          return;
        }
        onSaved(updated.menuId);
        onClose();
        return;
      }

      let menuId = savedMenuId;
      if (!menuId) {
        const saved = await saveMenuAction(menuInput);
        if (saved.error || !saved.menuId) {
          setError(saved.error ?? "Could not save the menu.");
          return;
        }
        menuId = saved.menuId;
        setSavedMenuId(menuId);
      }

      const selected = await selectOrderMenuAction({ circleId, menuId });
      if (selected.error) {
        setError(
          `The menu was saved to the library, but could not be used for this order: ${selected.error}`,
        );
        return;
      }

      onSaved(menuId);
      onClose();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save the menu. Try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  const scanning = step === "scanning";
  const editing = Boolean(editingMenu);
  const title = editing
    ? "Edit menu"
    : step === "review"
      ? "Review extracted menu"
      : step === "scanning"
        ? "Scanning menu"
        : "Upload menu";
  const description = editing
    ? "Update the menu name, restaurant, prices, sections, or items."
    : step === "review"
      ? "Check names, prices, and sections. Only the digital menu is saved; your photos are discarded."
      : step === "scanning"
        ? "Reading each photo into a structured menu. This can take a moment."
        : "Add one or more photos of the menu. You can confirm once all pages are ready.";

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      labelledBy="menu-upload-title"
      dismissible={!scanning && !saving}
      className="sm:h-[min(88dvh,820px)]"
    >
      <div className="border-b border-outline-variant px-4 pb-3 pt-4 pr-12 sm:px-5">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
          Digital menu
        </p>
        <h2
          id="menu-upload-title"
          className="mt-0.5 font-display text-xl font-semibold tracking-[-0.02em] text-on-surface"
        >
          {title}
        </h2>
        <p className="mt-1 text-xs leading-5 text-on-surface-variant">
          {description}
        </p>
      </div>

      {step === "select" ? (
        <>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              multiple
              className="sr-only"
              onChange={(event) => {
                if (event.target.files) void addFiles(event.target.files);
              }}
            />

            {photos.length === 0 ? (
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-5 py-10 text-center transition-colors",
                  dragActive
                    ? "border-primary bg-primary/5"
                    : "border-outline bg-surface-container-low",
                )}
              >
                <span className="flex size-12 items-center justify-center rounded-lg bg-surface-container text-primary">
                  <ImagePlus className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="font-display text-base font-semibold text-on-surface">
                    Add menu photos
                  </p>
                  <p className="text-xs leading-5 text-on-surface-variant">
                    Drop photos here or select them from your device. Add up to{" "}
                    {MAX_MENU_PHOTOS} images for multi-page menus.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={preparing}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {preparing ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload aria-hidden="true" />
                  )}
                  {preparing ? "Preparing..." : "Select photos"}
                </Button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-on-surface">
                    {photos.length}{" "}
                    {photos.length === 1 ? "photo" : "photos"} ready
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      preparing || photos.length >= MAX_MENU_PHOTOS
                    }
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Plus aria-hidden="true" />
                    Add more
                  </Button>
                </div>
                <ul
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleDrop}
                  className={cn(
                    "grid grid-cols-2 gap-3 rounded-lg sm:grid-cols-3",
                    dragActive && "bg-primary/5",
                  )}
                >
                  {photos.map((photo, index) => (
                    <li
                      key={photo.id}
                      className="group relative overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.dataUrl}
                        alt={`Menu photo ${index + 1}: ${photo.name}`}
                        className="aspect-[3/4] w-full object-cover"
                      />
                      <span className="absolute left-2 top-2 rounded-sm bg-inverse-surface/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-inverse-on-surface">
                        Page {index + 1}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${photo.name}`}
                        onClick={() =>
                          setPhotos((current) =>
                            current.filter((entry) => entry.id !== photo.id),
                          )
                        }
                        className="absolute right-2 top-2 inline-flex size-7 items-center justify-center rounded-md bg-inverse-surface/75 text-inverse-on-surface transition-colors hover:bg-error hover:text-on-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                      <p className="truncate px-2 py-1.5 text-[10px] text-on-surface-variant">
                        {photo.name}
                      </p>
                    </li>
                  ))}
                </ul>
                <p className="flex items-start gap-1.5 rounded-lg bg-surface-container-low px-3 py-2 text-[11px] leading-5 text-on-surface-variant">
                  <Sparkles
                    className="mt-0.5 size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Photos are sent for AI extraction and never stored. You will
                  review every item before saving.
                </p>
              </>
            )}

            {error ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-error-container bg-error-container/50 px-3 py-2 text-xs leading-5 text-on-error-container"
              >
                <AlertCircle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                {error}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-outline-variant px-4 py-3 sm:flex-row sm:justify-end sm:px-5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              disabled={preparing}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={preparing || photos.length === 0}
              onClick={() => void startScan()}
            >
              {preparing ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              Confirm & scan
            </Button>
          </div>
        </>
      ) : null}

      {step === "scanning" ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-xl bg-primary-container/15 text-primary">
            <Loader2 className="size-6 animate-spin" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-display text-lg font-semibold text-on-surface">
              {scanProgress
                ? `Scanning photo ${scanProgress.current} of ${scanProgress.total}`
                : "Scanning menu"}
            </p>
            <p className="mx-auto max-w-sm text-xs leading-5 text-on-surface-variant">
              Keep this open while each page is read. Longer menus can take a
              little while.
            </p>
          </div>
          <Progress
            value={
              scanProgress
                ? ((scanProgress.current - 0.5) / scanProgress.total) * 100
                : 0
            }
            max={100}
            tone="primary"
            className="max-w-sm"
            label="Menu scan progress"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={cancelScan}
          >
            Stop scanning
          </Button>
        </div>
      ) : null}

      {step === "review" && review ? (
        <>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem]">
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-on-surface-variant">
                  Menu name
                </span>
                <Input
                  value={review.name}
                  onChange={(event) =>
                    setReview({ ...review, name: event.target.value })
                  }
                  maxLength={100}
                  dir="auto"
                  placeholder="Menu name"
                  className="h-9 text-sm"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-on-surface-variant">
                  Restaurant
                </span>
                <Input
                  value={review.restaurantName}
                  onChange={(event) =>
                    setReview({
                      ...review,
                      restaurantName: event.target.value,
                    })
                  }
                  maxLength={100}
                  dir="auto"
                  placeholder="Optional"
                  className="h-9 text-sm"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-on-surface-variant">
                  Currency
                </span>
                <Input
                  value={review.currency}
                  onChange={(event) =>
                    setReview({
                      ...review,
                      currency: event.target.value
                        .toUpperCase()
                        .slice(0, 3),
                    })
                  }
                  maxLength={3}
                  autoCapitalize="characters"
                  placeholder="USD"
                  className="h-9 text-sm uppercase"
                />
              </label>
            </div>

            <div className="space-y-3">
              {review.sections.map((section, sectionIndex) => (
                <section
                  key={section.key}
                  className="space-y-3 rounded-lg border border-outline-variant bg-surface-container-low p-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-on-surface-variant">
                      Section {sectionIndex + 1}
                    </span>
                    <Input
                      value={section.title}
                      onChange={(event) =>
                        updateSection(section.key, {
                          title: event.target.value,
                        })
                      }
                      maxLength={80}
                      dir="auto"
                      aria-label={`Section ${sectionIndex + 1} title`}
                      placeholder="Section title"
                      className="h-8 min-w-0 flex-1 text-sm font-semibold"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-8 shrink-0 text-on-surface-variant hover:text-error"
                      aria-label={`Remove section ${section.title || sectionIndex + 1}`}
                      onClick={() => removeSection(section.key)}
                      disabled={review.sections.length === 1}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>

                  <div className="space-y-2">
                    {section.items.map((item, itemIndex) => (
                      <div
                        key={item.key}
                        className="space-y-2 rounded-md border border-outline-variant/70 bg-surface-container-lowest p-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <Input
                            value={item.name}
                            onChange={(event) =>
                              updateItem(section.key, item.key, {
                                name: event.target.value,
                              })
                            }
                            maxLength={120}
                            dir="auto"
                            aria-label={`Item ${itemIndex + 1} name`}
                            placeholder="Item name"
                            className="h-8 min-w-0 flex-1 text-sm font-medium"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="size-8 shrink-0 text-on-surface-variant hover:text-error"
                            aria-label={`Remove ${item.name || "item"}`}
                            onClick={() =>
                              removeItem(section.key, item.key)
                            }
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                        <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2">
                          <Input
                            value={item.description}
                            onChange={(event) =>
                              updateItem(section.key, item.key, {
                                description: event.target.value,
                              })
                            }
                            maxLength={400}
                            dir="auto"
                            aria-label={`Item ${itemIndex + 1} description`}
                            placeholder="Description (optional)"
                            className="h-8 text-xs"
                          />
                          <div className="relative">
                            <span
                              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 font-mono text-[10px] font-semibold text-on-surface-variant"
                              aria-hidden="true"
                            >
                              {review.currency || "?"}
                            </span>
                            <Input
                              value={item.price}
                              onChange={(event) =>
                                updateItem(section.key, item.key, {
                                  price: event.target.value,
                                })
                              }
                              type="number"
                              min="0"
                              step="0.01"
                              inputMode="decimal"
                              aria-label={`Item ${itemIndex + 1} price`}
                              placeholder="0.00"
                              className="h-8 pl-10 text-right text-xs font-semibold tabular-nums"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => addItem(section.key)}
                  >
                    <Plus aria-hidden="true" />
                    Add item
                  </Button>
                </section>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full border-dashed"
              onClick={addSection}
            >
              <Plus aria-hidden="true" />
              Add section
            </Button>

            {error ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-error-container bg-error-container/50 px-3 py-2 text-xs leading-5 text-on-error-container"
              >
                <AlertCircle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                {error}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-outline-variant px-4 py-3 sm:flex-row sm:justify-end sm:px-5">
            {editing ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={saving}
                onClick={onClose}
              >
                Cancel
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={saving}
                onClick={() => {
                  setError(null);
                  setSavedMenuId(null);
                  setStep("select");
                }}
              >
                <ArrowLeft aria-hidden="true" />
                Back to photos
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={saving}
              onClick={() => void saveAndUse()}
            >
              {saving ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {saving
                ? "Saving..."
                : editing
                  ? "Save changes"
                  : "Save menu & use"}
            </Button>
          </div>
        </>
      ) : null}

      {step === "review" && !error ? (
        <p className="sr-only" aria-live="polite">
          Menu extracted and ready for review.
        </p>
      ) : null}
      {step === "review" && savedMenuId ? (
        <p className="sr-only" aria-live="polite">
          <Check aria-hidden="true" /> Menu saved.
        </p>
      ) : null}
    </Modal>
  );
}
