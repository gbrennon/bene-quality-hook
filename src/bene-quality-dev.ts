import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { registerBeneCommand } from "./bene-quality.ts";

export default function beneQualityDev(pi: ExtensionAPI): void {
  registerBeneCommand(pi);
}
