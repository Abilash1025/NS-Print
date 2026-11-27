export interface FxFinish {
  /** One of: matte | gloss | soft | foil | emboss (each needs a material preset in fx-fin3d.js). */
  id: string;
  label: string;
  description: string;
  image: string;
}

export interface FxBrand {
  name: string;
  subtitle: string;
  tagline: string;
  phoneDisplay: string;
  email: string;
  addressLines: string[];
}

export interface FxFinishesOptions {
  finishes: readonly FxFinish[];
  foilDetailImage: string;
  brand: FxBrand;
}

/** Boots the finishes configurator + 3D stage inside the `.fx-fin` element; returns its dispose function. */
export function initFinishes(root: HTMLElement, options: FxFinishesOptions): () => void;
