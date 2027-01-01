"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Loader2,
  Maximize2,
  RefreshCw,
  Search,
  Upload,
  Utensils,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DoubleTabCard } from "@/components/ui/double-tab-card";
import { Input } from "@/components/ui/input";
import {
  addOrderItemAction,
  type OrderActionState,
} from "@/lib/actions/orders";
import { selectOrderMenuAction } from "@/lib/actions/menus";
import { isOrderEditable, type OrderPhase } from "@/lib/order-lifecycle";
import {
  countMenuItems,
  type MenuItemView,
  type MenuView,
} from "@/lib/menu-types";
import { cn } from "@/lib/utils";
import { MenuUploadModal } from "@/components/menus/menu-upload-modal";
import { SelectedMenuModal } from "@/components/menus/selected-menu-modal";

type MenuModal = "none" | "menu" | "upload" | "edit";

const addInitialState: OrderActionState = {
  error: null,
  addedAt: null,
  item: null,
  summaryId: null,
};

export function CircleMenuCard({
  circleId,
  currentUserId,
  orderPhase,
  selectedMenu,
  menus,
  defaultCurrency,
  className,
}: {
  circleId: string;
  currentUserId: string;
  orderPhase: OrderPhase;
  selectedMenu: MenuView | null;
  menus: MenuView[];
  defaultCurrency: string;
  className?: string;
}) {
  const router = useRouter();
  const orderLocked = !isOrderEditable(orderPhase);
  const propSelectedId = selectedMenu?.id ?? null;
  const [pickedMenuId, setPickedMenuId] = useState(propSelectedId);
  const [choosing, setChoosing] = useState(false);
  const [chooserSearch, setChooserSearch] = useState("");
  const [chooserError, setChooserError] = useState<string | null>(null);
  const [selectingMenuId, setSelectingMenuId] = useState<string | null>(null);
  const [modal, setModal] = useState<MenuModal>("none");
  const [editTarget, setEditTarget] = useState<MenuView | null>(null);
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [addedKey, setAddedKey] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);

  useEffect(() => {
    setPickedMenuId(propSelectedId);
  }, [propSelectedId, orderPhase]);

  useEffect(() => {
    if (orderLocked) {
      setModal("none");
      setEditTarget(null);
      setChoosing(false);
      setChooserError(null);
      setAddError(null);
    }
  }, [orderLocked]);

  const activeMenu = pickedMenuId
    ? menus.find((menu) => menu.id === pickedMenuId) ??
      (selectedMenu?.id === pickedMenuId ? selectedMenu : null)
    : null;
  const itemCount = activeMenu ? countMenuItems(activeMenu) : 0;
  const previewSections = activeMenu
    ? activeMenu.sections
        .slice(0, 3)
        .map((section) => section.title)
        .join(" · ")
    : "";

  const query = chooserSearch.trim().toLocaleLowerCase();
  const filteredMenus = query
    ? menus.filter((menu) =>
        [
          menu.name,
          menu.restaurantName ?? "",
          ...menu.sections.map((section) => section.title),
        ]
          .join(" ")
          .toLocaleLowerCase()
          .includes(query),
      )
    : menus;
  const restaurantGroups: Array<{ name: string; menus: MenuView[] }> = [];
  const restaurantGroupMap = new Map<
    string,
    { name: string; menus: MenuView[] }
  >();
  for (const menu of filteredMenus) {
    const name = menu.restaurantName?.trim() || "Other menus";
    const key = name.toLocaleLowerCase();
    let group = restaurantGroupMap.get(key);
    if (!group) {
      group = { name, menus: [] };
      restaurantGroupMap.set(key, group);
      restaurantGroups.push(group);
    }
    group.menus.push(menu);
  }

  async function chooseMenu(menu: MenuView) {
    if (selectingMenuId) return;
    if (orderLocked) {
      setChooserError("This order is locked. Wait for it to arrive, then start a new order.");
      return;
    }
    setChooserError(null);
    setSelectingMenuId(menu.id);
    try {
      const result = await selectOrderMenuAction({
        circleId,
        menuId: menu.id,
      });
      if (result.error) {
        setChooserError(result.error);
        return;
      }
      setPickedMenuId(menu.id);
      setChoosing(false);
      setModal("none");
      router.refresh();
    } catch (caught) {
      setChooserError(
        caught instanceof Error
          ? caught.message
          : "Could not choose this menu. Try again.",
      );
    } finally {
      setSelectingMenuId(null);
    }
  }

  async function handleAddItem(key: string, item: MenuItemView) {
    if (addingKey) return;
    if (orderLocked) {
      setAddError("This order is locked. Wait for it to arrive, then start a new order.");
      return;
    }
    setAddError(null);
    setAddingKey(key);
    const data = new FormData();
    data.set("circleId", circleId);
    data.set("label", item.name.trim().slice(0, 80));
    data.set(
      "price",
      item.priceCents != null ? (item.priceCents / 100).toFixed(2) : "",
    );
    try {
      const result = await addOrderItemAction(addInitialState, data);
      if (result.error) {
        setAddError(result.error);
        return;
      }
      setAddedKey(key);
      window.setTimeout(() => {
        setAddedKey((current) => (current === key ? null : current));
      }, 1800);
      router.refresh();
    } catch (caught) {
      setAddError(
        caught instanceof Error
          ? caught.message
          : "Could not add this item to the order.",
      );
    } finally {
      setAddingKey(null);
    }
  }

  function openChooser() {
    if (orderLocked) return;
    setChooserSearch("");
    setChooserError(null);
    setChoosing(true);
  }

  function openEdit() {
    if (!activeMenu) return;
    setAddError(null);
    setEditTarget(activeMenu);
    setModal("edit");
  }

  function handleSaved(menuId: string) {
    setPickedMenuId(menuId);
    setChoosing(false);
    setEditTarget(null);
    setModal("none");
    router.refresh();
  }

  function handleDeleted(menuId: string) {
    setEditTarget(null);
    setPickedMenuId((current) => (current === menuId ? null : current));
    router.refresh();
  }

  const secondaryTab = choosing
    ? `${restaurantGroups.length} ${
        restaurantGroups.length === 1 ? "restaurant" : "restaurants"
      }`
    : activeMenu
      ? `${itemCount} ${itemCount === 1 ? "item" : "items"}`
      : "Upload or choose";

  return (
    <>
      <DoubleTabCard
        tone="secondary"
        className={cn("shrink-0", className)}
        primaryTab={
          <>
            <Utensils className="size-3" aria-hidden="true" />
            Menu
          </>
        }
        secondaryTab={secondaryTab}
      >
        {choosing ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 shrink-0 px-2 text-[11px]"
                onClick={() => {
                  setChooserError(null);
                  setChoosing(false);
                }}
              >
                <ArrowLeft aria-hidden="true" />
                Back
              </Button>
              <p className="min-w-0 flex-1 truncate text-center text-[11px] font-semibold text-on-surface">
                Choose a restaurant
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 shrink-0 px-2 text-[11px]"
                onClick={() => setModal("upload")}
              >
                <Upload aria-hidden="true" />
                Upload
              </Button>
            </div>

            {menus.length > 3 ? (
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-on-surface-variant"
                  aria-hidden="true"
                />
                <Input
                  value={chooserSearch}
                  onChange={(event) => setChooserSearch(event.target.value)}
                  placeholder="Search restaurants or menus..."
                  aria-label="Search restaurants or menus"
                  className="h-8 pl-8 text-xs"
                />
              </div>
            ) : null}

            {chooserError ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-md border border-error-container bg-error-container/50 px-2.5 py-1.5 text-[11px] leading-4 text-on-error-container"
              >
                <AlertCircle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                {chooserError}
              </p>
            ) : null}

            {menus.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-outline bg-surface-container-low px-4 py-5 text-center">
                <span className="flex size-9 items-center justify-center rounded-md bg-surface-container text-primary">
                  <BookOpen className="size-4" aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-on-surface">
                    No saved restaurants yet
                  </p>
                  <p className="text-[11px] leading-4 text-on-surface-variant">
                    Upload a menu to add the first restaurant.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="h-8"
                  onClick={() => setModal("upload")}
                >
                  <Upload aria-hidden="true" />
                  Upload menu
                </Button>
              </div>
            ) : restaurantGroups.length === 0 ? (
              <div className="rounded-lg border border-dashed border-outline px-3 py-5 text-center">
                <p className="text-xs font-semibold text-on-surface">
                  No restaurants match that search.
                </p>
                <p className="mt-0.5 text-[11px] text-on-surface-variant">
                  Try a different name.
                </p>
              </div>
            ) : (
              <ul className="max-h-[17rem] space-y-2 overflow-y-auto pr-0.5">
                {restaurantGroups.map((group) => (
                  <li
                    key={group.name}
                    className="overflow-hidden rounded-lg border border-outline-variant/70 bg-surface-container-low"
                  >
                    <div className="flex items-center gap-2 border-b border-outline-variant/60 bg-surface-container px-2.5 py-1.5">
                      <Utensils
                        className="size-3.5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <p
                        dir="auto"
                        className="min-w-0 flex-1 truncate text-xs font-semibold text-on-surface"
                      >
                        {group.name}
                      </p>
                      <span className="shrink-0 text-[10px] text-on-surface-variant">
                        {group.menus.length}{" "}
                        {group.menus.length === 1 ? "menu" : "menus"}
                      </span>
                    </div>
                    <ul className="divide-y divide-outline-variant/60">
                      {group.menus.map((menu) => {
                        const menuItemCount = countMenuItems(menu);
                        const isSelecting = selectingMenuId === menu.id;
                        return (
                          <li key={menu.id}>
                            <button
                              type="button"
                              disabled={selectingMenuId !== null}
                              onClick={() => void chooseMenu(menu)}
                              className="group flex w-full items-center gap-2 px-2.5 py-2 text-left transition-colors hover:bg-surface-container-lowest focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60"
                            >
                              <span className="min-w-0 flex-1">
                                <span
                                  dir="auto"
                                  className="block truncate text-xs font-semibold text-on-surface"
                                >
                                  {menu.name}
                                </span>
                                <span className="mt-0.5 block text-[10px] text-on-surface-variant">
                                  {menu.sections.length}{" "}
                                  {menu.sections.length === 1
                                    ? "section"
                                    : "sections"}{" "}
                                  · {menuItemCount}{" "}
                                  {menuItemCount === 1 ? "item" : "items"} ·{" "}
                                  {menu.currency}
                                </span>
                              </span>
                              {isSelecting ? (
                                <Loader2
                                  className="size-3.5 shrink-0 animate-spin text-primary"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ChevronRight
                                  className="size-3.5 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : activeMenu ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                setAddError(null);
                setModal("menu");
              }}
              aria-label={`Open ${activeMenu.name}`}
              className="group flex w-full items-center gap-3 rounded-lg border border-outline-variant/70 bg-surface-container-low p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-container/15 text-primary">
                <BookOpen className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  dir="auto"
                  className="block truncate font-display text-sm font-semibold text-on-surface"
                >
                  {activeMenu.name}
                </span>
                <span
                  dir="auto"
                  className="mt-0.5 block truncate text-[11px] text-on-surface-variant"
                >
                  {activeMenu.restaurantName ||
                    previewSections ||
                    "Tap to open and add items"}
                </span>
              </span>
              <Maximize2
                className="size-3.5 shrink-0 text-on-surface-variant transition-transform group-hover:scale-110"
                aria-hidden="true"
              />
            </button>
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 flex-1 truncate text-[11px] text-on-surface-variant">
                {activeMenu.sections.length}{" "}
                {activeMenu.sections.length === 1 ? "section" : "sections"} ·{" "}
                {orderLocked
                  ? "View only"
                  : "Tap to add items to the order"}
              </p>
              {!orderLocked ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 shrink-0 px-2 text-[11px]"
                  onClick={openChooser}
                >
                  <RefreshCw aria-hidden="true" />
                  Change
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {orderLocked ? (
              <p className="text-[11px] leading-4 text-on-surface-variant">
                This order is locked. Wait for it to arrive, then start a new order.
              </p>
            ) : (
              <>
                <p className="text-[11px] leading-4 text-on-surface-variant">
                  Upload menu photos or choose a saved menu. Tap a dish to add
                  it to the order.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="w-full"
                    onClick={() => setModal("upload")}
                  >
                    <Upload aria-hidden="true" />
                    Upload
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={openChooser}
                  >
                    <BookOpen aria-hidden="true" />
                    Choose
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </DoubleTabCard>

      <SelectedMenuModal
        open={modal === "menu"}
        onClose={() => setModal("none")}
        circleId={circleId}
        menu={activeMenu}
        canManage={activeMenu?.createdBy.id === currentUserId}
        canAdd={!orderLocked}
        addingKey={addingKey}
        addedKey={addedKey}
        error={addError}
        onChangeMenu={() => {
          setAddError(null);
          setModal("none");
          openChooser();
        }}
        onAddItem={(key, item) => void handleAddItem(key, item)}
        onEdit={openEdit}
        onDeleted={handleDeleted}
      />

      <MenuUploadModal
        open={modal === "upload" || modal === "edit"}
        onClose={() => {
          setModal("none");
          setEditTarget(null);
        }}
        circleId={circleId}
        defaultCurrency={defaultCurrency}
        editingMenu={modal === "edit" ? editTarget : null}
        onSaved={handleSaved}
      />
    </>
  );
}
