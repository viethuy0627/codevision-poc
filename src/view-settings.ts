import { readLocal, writeLocal } from "./workspace";
export interface ViewSettings {
  mode: "data" | "graph" | "list" | "tree";
  link: string;
  right: string;
  root: string;
  visited: string;
  parent: string;
  distance?: string;
  source?: string;
  target?: string;
}
export const defaultView: ViewSettings = {
  mode: "data",
  link: "next",
  right: "right",
  root: "",
  visited: "",
  parent: "",
};
export function loadView(key: string): ViewSettings {
  return (
    readLocal<Record<string, ViewSettings>>("cv-views", {})[key] ?? defaultView
  );
}
export function saveView(key: string, value: ViewSettings) {
  const list = readLocal<Record<string, ViewSettings>>("cv-views", {});
  return writeLocal(
    "cv-views",
    Object.fromEntries(
      [[key, value], ...Object.entries(list).filter(([k]) => k !== key)].slice(
        0,
        20,
      ),
    ),
  );
}
