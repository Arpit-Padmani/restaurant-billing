import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { GlobalLoader } from "./components/ui/GlobalLoader";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Billing } from "./pages/Billing";
import { Coupons } from "./pages/Coupons";
import { CustomerProfile } from "./pages/CustomerProfile";
import { Customers } from "./pages/Customers";
import { Dashboard } from "./pages/Dashboard";
import { Invoices } from "./pages/Invoices";
import { Kitchen } from "./pages/Kitchen";
import { Login } from "./pages/Login";
import { Menu } from "./pages/Menu";
import { OrderHistory } from "./pages/OrderHistory";
import { Payment } from "./pages/Payment";
import { Pos } from "./pages/Pos";
import { Receipt } from "./pages/Receipt";
import { SettingsPage } from "./pages/SettingsPage";
import { StaffUsers } from "./pages/StaffUsers";
import { Tables } from "./pages/Tables";

export default function App() {
  return <><GlobalLoader /><Routes>
    <Route path="/login" element={<Login />} />
    <Route element={<ProtectedRoute />}><Route element={<AppShell />}>
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/tables" element={<Tables />} />
      <Route path="/pos" element={<Pos />} />
      <Route path="/orders" element={<Navigate to="/orders/history" replace />} />
      <Route path="/order/history" element={<Navigate to="/orders/history" replace />} />
      <Route path="/orders/history" element={<OrderHistory />} />
      <Route path="/billing/:orderId" element={<Billing />} />
      <Route path="/payment/:invoiceId" element={<Payment />} />
      <Route path="/receipt/:invoiceId" element={<Receipt />} />
      <Route path="/kitchen" element={<Kitchen />} />
      <Route path="/invoices" element={<Invoices />} />
      <Route path="/customers" element={<Customers />} />
      <Route path="/customers/:id" element={<CustomerProfile />} />
      <Route path="/coupons" element={<Coupons />} />
      <Route path="/menu" element={<Menu />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/settings/users" element={<StaffUsers />} />
    </Route></Route>
    <Route path="*" element={<Navigate to="/tables" replace />} />
  </Routes></>;
}
