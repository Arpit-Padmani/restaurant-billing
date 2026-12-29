import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { homeFor, matchNav } from "../navigation";

/** Needs sign-in, and redirects to the role's home when the role can't open the screen. (The API enforces this too.) */
export function ProtectedRoute() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user) return <Navigate to="/login" replace />;
  const item = matchNav(pathname);
  if (item && !item.roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}
