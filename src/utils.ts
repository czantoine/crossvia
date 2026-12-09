import type { Note } from "./types";

export const noteColorOptions = [
  { value: "mint", hex: "#79818a", english: "Graphite", french: "Gris graphite" },
  { value: "blue", hex: "#7195bd", english: "Blue", french: "Bleu" },
  { value: "coral", hex: "#d78a72", english: "Coral", french: "Corail" },
  { value: "yellow", hex: "#c6a755", english: "Yellow", french: "Jaune" },
  { value: "violet", hex: "#9b8cb5", english: "Violet", french: "Violet" },
  { value: "pink", hex: "#c7809e", english: "Pink", french: "Rose" },
] as const;

export function noteColorHex(value: string) {
  return noteColorOptions.find((option) => option.value === value)?.hex ?? noteColorOptions[0].hex;
}

export function normalizedLinkTarget(value: string) {
  let decoded = value.split("|")[0].split("#")[0].trim().replace(/\\/g, "/");
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep malformed percent-encoding as literal link text.
  }
  return decoded.replace(/\.md$/i, "").toLocaleLowerCase();
}

export function resolveNoteLink(target: string, notes: Note[]) {
  const normalized = normalizedLinkTarget(target);
  const basename = normalized.split("/").pop()?.replace(/[-_]+/g, " ") ?? normalized;
  return notes.find((note) => normalizedLinkTarget(note.filePath ?? "") === normalized)
    ?? notes.find((note) => note.title.toLocaleLowerCase() === normalized)
    ?? notes.find((note) => note.title.toLocaleLowerCase() === basename);
}

export function resolveFolderLink(target: string, folders: string[]) {
  const normalized = normalizedLinkTarget(target).replace(/^folder:/i, "").replace(/\/+$/, "");
  const basename = normalized.split("/").pop()?.replace(/[-_]+/g, " ") ?? normalized;
  return folders.find((folder) => folder.toLocaleLowerCase() === normalized)
    ?? folders.find((folder) => folder.toLocaleLowerCase() === basename);
}
