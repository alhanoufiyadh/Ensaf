import { SECTORS, type Sector } from "./constants";

export const newComplaintPath = "/beneficiary/complaints/new";

export function parseSector(value: unknown): Sector | undefined {
  return SECTORS.find((sector) => sector === value);
}

export function sectorComplaintHref(sector: Sector) {
  return `${newComplaintPath}?sector=${sector}`;
}

// Only this fixed destination can be carried through registration and OTP.
export function sectorReturnPath(value: unknown) {
  if (value === newComplaintPath) return newComplaintPath; // assistant hand-off: straight to the form
  return SECTORS.map(sectorComplaintHref).find((href) => href === value);
}

export function withSectorReturn(path: string, next: unknown) {
  const href = sectorReturnPath(next);
  return href ? `${path}?next=${encodeURIComponent(href)}` : path;
}
