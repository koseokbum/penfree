import type { RecordDef } from "./types.ts";
import { followup } from "./followup.ts";
import { initial } from "./initial.ts";

export const RECORDS: RecordDef[] = [followup, initial];

export const recordById = (id: string) => RECORDS.find((r) => r.id === id) ?? followup;
