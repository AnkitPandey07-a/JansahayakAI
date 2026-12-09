import { Navigate } from "react-router";
import { useAuth } from "../../context/AuthContext";

function PublicRoute({ children }) {
  const { isAuthenticated, isLoading, isAdmin } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  if (isAuthenticated) {
    return (
      <Navigate
        to={isAdmin ? "/admin/dashboard" : "/dashboard"}
        replace
      />
    );
  }

  return children;
}

export default PublicRoute;
