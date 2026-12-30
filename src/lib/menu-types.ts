export type MenuItemView = {
  id: string;
  name: string;
  description: string | null;
  priceCents: number | null;
  sortOrder: number;
};

export type MenuSectionView = {
  id: string;
  title: string;
  sortOrder: number;
  items: MenuItemView[];
};

export type MenuView = {
  id: string;
  name: string;
  restaurantName: string | null;
  currency: string;
  updatedAt: string;
  createdBy: {
    id: string;
    displayName: string;
  };
  sections: MenuSectionView[];
};

export type MenuDraftSection = {
  title: string;
  items: Array<{
    name: string;
    description: string | null;
    priceCents: number | null;
  }>;
};

export type MenuDraftInput = {
  name: string;
  restaurantName: string | null;
  currency: string;
  sections: MenuDraftSection[];
};

export type OcrMenuPage = {
  name: string | null;
  restaurantName: string | null;
  currency: string | null;
  sections: Array<{
    title: string;
    items: Array<{
      name: string;
      description: string | null;
      priceCents: number | null;
    }>;
  }>;
};

export function isValidCurrency(value: string): boolean {
  if (!/^[A-Za-z]{3}$/.test(value)) return false;
  try {
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: value.toUpperCase(),
    }).format(0);
    return true;
  } catch {
    return false;
  }
}

export function countMenuItems(menu: MenuView): number {
  return menu.sections.reduce((total, section) => total + section.items.length, 0);
}
