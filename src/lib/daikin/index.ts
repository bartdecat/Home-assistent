import "server-only";
import { authSecret, daikinConfig } from "@/lib/config";
import { getStore } from "@/lib/storage/store";
import { createDaikinService, type DaikinService } from "./service";

/** De Daikin-dienst met de echte opslag en instellingen, of null als Daikin niet ingesteld is. */
export function getDaikin(): DaikinService | null {
  const config = daikinConfig();
  if (!config) return null;
  return createDaikinService({ store: getStore(), secret: authSecret(), config });
}
