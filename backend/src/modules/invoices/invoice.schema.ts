import { z } from "zod";

/** The coupon is chosen at the last step of billing, by code. Coupons are never tied to a customer. */
export const invoiceRequestSchema = z.object({
  order_id: z.string().min(1), customer_id: z.string().nullable().optional(),
  coupon_code: z.string().trim().toUpperCase().optional().transform(v => v || undefined), manual_discount: z.number().int().min(0).default(0),
});
const payment = z.object({ mode: z.enum(["cash", "upi", "card"]), amount: z.number().int().positive(), reference: z.string().trim().max(60).default("") });
export const paymentsSchema = z.union([z.object({ payments: z.array(payment).min(1) }), payment.transform(p => ({ payments: [p] }))]);
export const voidSchema = z.object({ reason: z.string().trim().min(1, "Enter a reason for voiding").max(200) });
export type InvoiceRequest = z.infer<typeof invoiceRequestSchema>;
