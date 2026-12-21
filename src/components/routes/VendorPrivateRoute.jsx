import { useSelector } from "react-redux";
import { Navigate, useLocation } from "react-router-dom";
import { loginLinkProps } from "../../utils/loginReturn";

const VendorPrivateRoute = ({ children }) => {
  const vendor = useSelector((state) => state.vendorAuth.vendor);
  const location = useLocation();
  if (vendor) return children;
  // Back to this dashboard page once logged in.
  const { to, state } = loginLinkProps(location, "/vendor-login");
  return <Navigate to={to} state={state} replace />;
};

export default VendorPrivateRoute;
