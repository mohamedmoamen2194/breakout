"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Utensils,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { deleteMenuAction } from "@/lib/actions/menus";
import {
  countMenuItems,
  type MenuItemView,
  type MenuView,
} from "@/lib/menu-types";
import { formatMoney } from "@/lib/utils";

export function SelectedMenuModal({
  open,
  onClose,
  circleId,
  menu,
  canManage,
  canAdd,
  addingKey,
  addedKey,
  error,
  onChangeMenu,
  onAddItem,
  onEdit,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  circleId: string;
  menu: MenuView | null;
  canManage: boolean;
  canAdd: boolean;
  addingKey: string | null;
  addedKey: string | null;
  error: string | null;
  onChangeMenu: () => void;
  onAddItem: (key: string, item: MenuItemView) => void;
  onEdit: () => void;
  onDeleted: (menuId: string) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmDelete(false);
    setDeleting(false);
    setDeleteError(null);
  }, [menu?.id, open]);

  async function handleDelete() {
    if (!menu || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteMenuAction({ menuId: menu.id, circleId });
      if (result.error) {
        setDeleteError(result.error);
        setConfirmDelete(false);
        return;
      }
      onDeleted(menu.id);
      onClose();
    } catch (caught) {
      setDeleteError(
        caught instanceof Error
          ? caught.message
          : "Could not delete this menu. Try again.",
      );
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  if (!menu) return null;
  const itemCount = countMenuItems(menu);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="full"
      labelledBy="selected-menu-title"
      className="h-[100dvh] max-h-[100dvh] rounded-none border-0 sm:h-[min(92dvh,920px)] sm:max-h-[92dvh] sm:rounded-xl sm:border"
    >
      <div className="shrink-0 border-b border-outline-variant bg-surface-container-lowest px-4 pb-3 pt-4 pr-12 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
            Digital menu
          </p>
          <Badge variant="outline" size="sm">
            {menu.currency}
          </Badge>
        </div>
        <h2
          id="selected-menu-title"
          dir="auto"
          className="mt-0.5 break-words font-display text-2xl font-semibold leading-tight tracking-[-0.02em] text-on-surface"
        >
          {menu.name}
        </h2>
        <p className="mt-1 text-xs text-on-surface-variant">
          {menu.restaurantName ? (
            <span dir="auto" className="font-semibold text-on-surface">
              {menu.restaurantName} ·{" "}
            </span>
          ) : null}
          {menu.sections.length}{" "}
          {menu.sections.length === 1 ? "section" : "sections"} · {itemCount}{" "}
          {itemCount === 1 ? "item" : "items"}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-surface-container-low px-4 py-4 sm:px-6">
        {error || deleteError ? (
          <p
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-lg border border-error-container bg-error-container/50 px-3 py-2 text-xs leading-5 text-on-error-container"
          >
            <AlertCircle
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            {error ?? deleteError}
          </p>
        ) : null}

        {!canAdd ? (
          <p className="mb-4 flex items-start gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-xs leading-5 text-on-surface-variant">
            <AlertCircle
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            This order is locked. The menu is view only.
          </p>
        ) : null}

        {menu.sections.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-outline bg-surface-container-lowest px-6 py-12 text-center">
            <Utensils
              className="size-5 text-on-surface-variant"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-on-surface">
              This menu has no sections yet.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {menu.sections.map((section) => (
              <section key={section.id} className="space-y-2">
                <div className="flex items-center gap-2 border-b border-outline-variant pb-1.5">
                  <h3
                    dir="auto"
                    className="min-w-0 flex-1 break-words font-display text-base font-semibold text-on-surface"
                  >
                    {section.title}
                  </h3>
                  <span className="shrink-0 text-[10px] text-on-surface-variant">
                    {section.items.length}{" "}
                    {section.items.length === 1 ? "item" : "items"}
                  </span>
                </div>
                {section.items.length === 0 ? (
                  <p className="py-2 text-xs text-on-surface-variant">
                    No items in this section.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {section.items.map((item) => {
                      const key = `${section.id}:${item.id}`;
                      const isAdding = addingKey === key;
                      const isAdded = addedKey === key;
                      const formattedPrice = formatMoney(
                        item.priceCents,
                        menu.currency,
                      );
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            disabled={addingKey !== null || !canAdd}
                            onClick={() => onAddItem(key, item)}
                            aria-label={
                              canAdd
                                ? `Add ${item.name} to order`
                                : `${item.name} (order is locked)`
                            }
                            className="group flex w-full items-center gap-3 rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default disabled:opacity-60"
                          >
                            <span className="min-w-0 flex-1">
                              <span
                                dir="auto"
                                className="block break-words text-sm font-semibold leading-5 text-on-surface"
                              >
                                {item.name}
                              </span>
                              {item.description ? (
                                <span
                                  dir="auto"
                                  className="mt-0.5 block text-[11px] leading-4 text-on-surface-variant"
                                >
                                  {item.description}
                                </span>
                              ) : null}
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1">
                              <span className="whitespace-nowrap text-xs font-bold tabular-nums text-on-surface">
                                {formattedPrice ?? "No price"}
                              </span>
                              <span
                                className={
                                  isAdded
                                    ? "inline-flex size-7 items-center justify-center rounded-md bg-success-container text-on-success-container"
                                    : "inline-flex size-7 items-center justify-center rounded-md bg-surface-container-high text-primary transition-colors group-hover:bg-primary group-hover:text-on-primary"
                                }
                              >
                                {isAdding ? (
                                  <Loader2
                                    className="size-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : isAdded ? (
                                  <Check
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Plus
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}
      </div>

      {confirmDelete ? (
        <div className="flex shrink-0 flex-col gap-2 border-t border-outline-variant bg-surface-container-lowest px-4 py-3 sm:flex-row sm:items-center sm:px-6">
          <p className="min-w-0 flex-1 text-xs leading-5 text-error">
            Delete &ldquo;{menu.name}&rdquo;? This cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={() => {
                setConfirmDelete(false);
                setDeleteError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleting}
              onClick={() => void handleDelete()}
            >
              {deleting ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
              {deleting ? "Deleting..." : "Delete menu"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-outline-variant bg-surface-container-lowest px-4 py-3 sm:px-6">
          {canManage && canAdd ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onEdit}
              >
                <Pencil aria-hidden="true" />
                Edit
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-on-surface-variant hover:text-error"
                onClick={() => {
                  setDeleteError(null);
                  setConfirmDelete(true);
                }}
              >
                <Trash2 aria-hidden="true" />
                Delete
              </Button>
            </>
          ) : null}
          <span className="hidden flex-1 sm:block" />
          {canAdd ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onChangeMenu}
            >
              <RefreshCw aria-hidden="true" />
              Change menu
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      )}
    </Modal>
  );
}
