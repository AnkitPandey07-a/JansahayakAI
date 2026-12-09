import {
  BarChart3,
  Bell,
  BookOpen,
  Files,
  LayoutDashboard,
  Settings,
  Users,
} from "lucide-react";

export const adminNavigation = [
  {
    label: "Dashboard",
    path: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Scheme Management",
    path: "/admin/schemes",
    icon: BookOpen,
  },
  {
    label: "Documents",
    path: "/admin/documents",
    icon: Files,
  },
  {
    label: "User Management",
    path: "/admin/users",
    icon: Users,
  },
  {
    label: "Analytics",
    path: "/admin/analytics",
    icon: BarChart3,
  },
  {
    label: "Notifications",
    path: "/admin/notifications",
    icon: Bell,
  },
  {
    label: "Settings",
    path: "/admin/settings",
    icon: Settings,
  },
];
