import { z } from "zod";
import { SettingModel } from "./setting.model.js";

export const settingsSchema = z.object({
  restaurant_name: z.string().trim().min(1).max(80),
  branch: z.string().trim().max(60).optional(),
  address: z.string().trim().max(200).default(""),
  phone: z.string().trim().max(20).default(""),
  gstin: z.string().trim().toUpperCase().regex(/^(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])?$/, "Invalid GSTIN").default(""),
  tax_rate: z.number().min(0).max(28),
  invoice_prefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,6}$/, "2–6 letters or digits"),
  upi_id: z.string().trim().max(60).default(""),
});

export const getSettings = async () => (await SettingModel.findOneAndUpdate({ key: "main" }, { $setOnInsert: { key: "main" } }, { upsert: true, new: true }))!;
export async function saveSettings(input: z.infer<typeof settingsSchema>) {
  return (await SettingModel.findOneAndUpdate({ key: "main" }, { $set: input }, { upsert: true, new: true }))!;
}
