import { fileStore } from "./file";
import type { Store } from "./types";

/** The JSON file store. Swap in your own implementation of Store here. */
export function getStore(): Store {
  return fileStore;
}

export type { Store } from "./types";
