import { getQualityMenuItems, type QualityMenuItem } from "../quality-menu.ts";

export type OmpQualityMenuItem = QualityMenuItem;

export function getOmpQualityMenuItems(): readonly OmpQualityMenuItem[] {
  return getQualityMenuItems();
}
