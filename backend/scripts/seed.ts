import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { istDay } from "../src/lib/dates.js";
import { CouponModel } from "../src/modules/coupons/coupon.model.js";
import { CustomerModel } from "../src/modules/customers/customer.model.js";
import { nextSeq } from "../src/modules/common/counter.model.js";
import { calculateBill } from "../src/modules/invoices/billing.calculator.js";
import { InvoiceModel } from "../src/modules/invoices/invoice.model.js";
import { CategoryModel, MenuItemModel } from "../src/modules/menu/menu.model.js";
import { OrderModel } from "../src/modules/orders/order.model.js";
import { SettingModel } from "../src/modules/settings/setting.model.js";
import { TableModel } from "../src/modules/tables/table.model.js";
import { UserModel } from "../src/modules/users/user.model.js";

/** Idempotent: safe to run again. Demo logins use the password "demo123". */
await connectDatabase();
const hash = await bcrypt.hash("demo123", 10);
const users = [["Admin User", "admin@demo.com", "admin"], ["Cashier Priya", "cashier@demo.com", "cashier"], ["Waiter Ravi", "waiter@demo.com", "waiter"], ["Chef Kiran", "kitchen@demo.com", "kitchen"]] as const;
for (const [name, email, role] of users) await UserModel.updateOne({ email }, { $setOnInsert: { name, email, role, password_hash: hash, is_active: true } }, { upsert: true });
await SettingModel.updateOne({ key: "main" }, { $setOnInsert: { key: "main", restaurant_name: "Mirch & Masala", branch: "Koramangala", address: "12, 5th Block, Bengaluru 560095", phone: "080 4000 1234", gstin: "29ABCDE1234F1Z5", tax_rate: 5, invoice_prefix: "INV", upi_id: "mirchmasala@icici" } }, { upsert: true });

const cats = ["Farsan & Starters", "Sabzi & Main Course", "Breads & Rotli", "Rice & Khichdi", "Thali & Combos", "Sweets & Beverages"]; const catId: Record<string, unknown> = {};
for (const [i, name] of cats.entries()) catId[name] = (await CategoryModel.findOneAndUpdate({ name }, { $set: { sort_order: i } }, { upsert: true, new: true }))._id;
const menu: [string, string, number, boolean, string][] = [
  ["Khaman Dhokla", "Farsan & Starters", 12000, true, "Soft steamed gram flour cakes tempered with mustard and curry leaves"],
  ["Khandvi", "Farsan & Starters", 14000, true, "Delicate gram flour rolls with coconut and sesame tempering"],
  ["Fafda Jalebi", "Farsan & Starters", 16000, true, "Crispy gram flour strips paired with warm saffron jalebi"],
  ["Patra (Alu Vadi)", "Farsan & Starters", 15000, true, "Spiced colocasia leaf rolls steamed and toasted with sesame"],
  ["Sev Khamani", "Farsan & Starters", 14500, true, "Crumbled spiced dhokla topped with sev, pomegranate and coriander"],
  ["Dalvada", "Farsan & Starters", 13000, true, "Crispy moong dal fritters served with fried green chillies and chutney"],
  ["Undhiyu", "Sabzi & Main Course", 28000, true, "Classic Surti mixed vegetable curry with spiced muthiya"],
  ["Sev Tameta Nu Shaak", "Sabzi & Main Course", 22000, true, "Tangy sweet-spicy tomato curry topped with thick besan sev"],
  ["Lasaniya Batata", "Sabzi & Main Course", 21000, true, "Kathiyawadi baby potatoes simmered in garlic gravy"],
  ["Ringan No Olo", "Sabzi & Main Course", 23000, true, "Smoky roasted brinjal mash cooked with green garlic and spices"],
  ["Bhindi Masala (Gujarati)", "Sabzi & Main Course", 20000, true, "Crispy okra tossed with peanuts, sesame and mild sweet spices"],
  ["Gujarati Kadhi", "Sabzi & Main Course", 15000, true, "Sweet and tangy yogurt-besan curry tempered with whole spices"],
  ["Gujarati Dal", "Sabzi & Main Course", 16000, true, "Comforting sweet-sour toor dal with peanuts, kokum and jaggery"],
  ["Bajra No Rotlo", "Breads & Rotli", 6500, true, "Rustic pearl millet flatbread finished with pure ghee"],
  ["Thepla (Methi)", "Breads & Rotli", 8000, true, "Soft fenugreek-spiced whole wheat flatbread served with chhundo"],
  ["Bhakri", "Breads & Rotli", 5500, true, "Crisp whole wheat flatbread brushed with homemade ghee"],
  ["Puri (4 pcs)", "Breads & Rotli", 7000, true, "Puffed golden whole wheat puris"],
  ["Fulka Rotli (Ghee)", "Breads & Rotli", 3000, true, "Soft hand-rolled wheat roti topped with desi ghee"],
  ["Vaghareli Khichdi", "Rice & Khichdi", 19000, true, "Tempered rice and moong dal khichdi with vegetables and ghee"],
  ["Gujarati Dal Khichdi", "Rice & Khichdi", 18000, true, "Classic comfort khichdi served with Gujarati kadhi"],
  ["Masala Khichdi", "Rice & Khichdi", 21000, true, "Rich spiced Kathiyawadi khichdi with seasonal vegetables"],
  ["Gujarati Executive Thali", "Thali & Combos", 32000, true, "2 sabzi, dal, kadhi, rotli, rice, farsan and sweet"],
  ["Kathiyawadi Special Thali", "Thali & Combos", 36000, true, "Lasaniya batata, ringan olo, bajra rotlo, khichdi, kadhi and chaas"],
  ["Shrikhand (Kesar Elaichi)", "Sweets & Beverages", 14000, true, "Creamy strained yogurt dessert flavoured with saffron and cardamom"],
  ["Mohanthal", "Sweets & Beverages", 13000, true, "Rich roasted gram flour fudge garnished with almonds and pistachio"],
  ["Aamras", "Sweets & Beverages", 16000, true, "Chilled Alphonso mango pulp served with a pinch of cardamom"],
  ["Masala Chaas", "Sweets & Beverages", 5500, true, "Chilled spiced buttermilk with roasted cumin and coriander"],
  ["Kesar Lassi", "Sweets & Beverages", 9500, true, "Thick sweet yogurt lassi infused with saffron strands"],
  ["Masala Chai", "Sweets & Beverages", 4500, true, "Gujarati-style ginger cardamom milk tea"],
];
for (const [name, c, price, is_veg, description] of menu) await MenuItemModel.updateOne({ name }, { $set: { category_id: catId[c], price, is_veg, is_available: true, description } }, { upsert: true });
for (const [i, zone] of ["Main Hall", "Main Hall", "Main Hall", "Main Hall", "Patio", "Patio", "Window", "Window"].entries()) { const name = `T-0${i + 1}`; await TableModel.updateOne({ name }, { $setOnInsert: { name, capacity: i % 3 === 0 ? 2 : 4, zone } }, { upsert: true }); }
const custs = [["Ananya Rao", "9845067890"], ["Priya Nair", "9886012345"], ["Rahul Mehta", "9900112233"], ["Sana Khan", "9741098765"]];
for (const [name, phone] of custs) await CustomerModel.updateOne({ phone }, { $setOnInsert: { name, phone } }, { upsert: true });
const day = (offset: number) => { const d = new Date(Date.now() + offset * 86400000 + 5.5 * 3600000); return d.toISOString().slice(0, 10); };
const coupons = [["FESTIVE10", "percent", 10, 15000, 50000, 1000], ["LUNCH50", "flat", 5000, null, 30000, 1000], ["WELCOME100", "flat", 10000, null, 60000, 200]] as const;
for (const [code, type, value, max, min, limit] of coupons) await CouponModel.updateOne({ code }, { $setOnInsert: { code, type, value, max_discount: max, min_order_amount: min, valid_from: day(-10), valid_to: day(60), usage_limit: limit, used_count: 0, is_active: true } }, { upsert: true });

// A week of paid bills so the dashboard has data (only when there are none).
if ((await InvoiceModel.countDocuments()) === 0) {
  const admin = (await UserModel.findOne({ email: "cashier@demo.com" }))!; const items = await MenuItemModel.find(); const customers = await CustomerModel.find(); const modes = ["cash", "upi", "card"] as const;
  for (let d = 6; d >= 0; d--) for (let n = 0; n < 6 + (d % 3); n++) {
    const picks = [0, 1, 2].map(k => items[(n * 3 + k + d) % items.length]); const lines = picks.map((m, k) => ({ menu_item_id: m._id, item_name: m.name, unit_price: m.price, qty: 1 + ((n + k) % 3), is_veg: m.is_veg, note: "" }));
    const subtotal = lines.reduce((t, l) => t + l.qty * l.unit_price, 0); const bill = calculateBill(subtotal, null, 0, 5); const at = new Date(Date.now() - d * 86400000 - n * 40 * 60000);
    const order = await OrderModel.create({ order_no: await nextSeq("order"), type: "takeaway", status: "paid", customer_name: "", items: lines.map(l => ({ ...l, kitchen_status: "served" })), created_by: admin._id, created_at: at, updated_at: at });
    const c = customers[n % customers.length]; const seq = await nextSeq(`invoice-${new Date().getFullYear()}`);
    await InvoiceModel.create({ invoice_no: `INV-${new Date().getFullYear()}-${String(seq).padStart(6, "0")}`, order_id: order._id, order_no: order.order_no, customer_id: c._id, customer_name: c.name, phone: c.phone, type_label: "Takeaway", lines, subtotal, coupon_discount: 0, manual_discount: 0, tax_rate: 5, cgst: bill.cgst, sgst: bill.sgst, round_off: bill.roundOff, grand_total: bill.grandTotal, status: "paid", payments: [{ mode: modes[n % 3], amount: bill.grandTotal, reference: "", received_by: admin._id, paid_at: at }], created_by: admin._id, created_at: at, updated_at: at });
  }
}
console.log(`Seed complete (${istDay()}). Demo logins: admin|cashier|waiter|kitchen@demo.com / demo123`);
await disconnectDatabase(); await mongoose.disconnect();
