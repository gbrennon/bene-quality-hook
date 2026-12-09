import { getQualityMenuItems, type QualityMenuItem } from "../quality-menu.ts";

export type PiQualityMenuItem = QualityMenuItem;

export function getPiQualityMenuItems(): readonly PiQualityMenuItem[] {
  return getQualityMenuItems();
}
