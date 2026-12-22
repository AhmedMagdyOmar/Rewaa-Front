import {
  House,
  LayoutDashboard,
  Video,
  BookOpen,
  Users,
  CreditCard,
  FileQuestion,
  HelpCircle,
  LucideIcon,
  Compass,
  ShoppingBag,
  MessageCircle,
} from "lucide-react";
import { getWhatsAppUrl } from "@/components/ui/phone-link";
import { AUTHORITIES } from "@/lib/permissions";

export const SUPPORT_WHATSAPP_PHONE = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "+201029094109";
export const SUPPORT_WHATSAPP_URL = getWhatsAppUrl(SUPPORT_WHATSAPP_PHONE);

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  isExternal?: boolean;
  /** Shorter label for the mobile bottom tab bar (translation key). */
  mobileLabel?: string;
  /** Icon for the mobile bottom tab bar, when it differs from the sidebar one. */
  mobileIcon?: LucideIcon;
  /** Authorities (any-of) required to see this item. Omitted = always visible. */
  permissions?: readonly string[];
}

export interface NavConfig {
  primaryLink: {
    label: string;
    href: string;
  };
  sidebarNav: NavItem[];
}

export const navConfig: NavConfig = {
  primaryLink: {
    label: "Dashboard",
    href: "/dashboard",
  },
  sidebarNav: [
    {
      label: "Dashboard",
      mobileLabel: "home",
      href: "/dashboard",
      icon: LayoutDashboard,
      mobileIcon: House,
    },
    {
      label: "Courses",
      href: "/dashboard/courses",
      icon: BookOpen,
      permissions: [AUTHORITIES.course.read],
    },
    {
      label: "Lessons",
      href: "/dashboard/lessons",
      icon: Video,
      permissions: [AUTHORITIES.course.read],
    },
    {
      label: "Exams",
      href: "/dashboard/exams",
      icon: FileQuestion,
      permissions: [AUTHORITIES.exam.read],
    },
    {
      label: "Questions",
      href: "/dashboard/questions",
      icon: HelpCircle,
      permissions: [AUTHORITIES.question.read],
    },
    {
      label: "Students",
      href: "/dashboard/students",
      icon: Users,
      permissions: [AUTHORITIES.student.read],
    },
    {
      label: "Billing",
      href: "/dashboard/billing",
      icon: CreditCard,
      permissions: [AUTHORITIES.finance.readPayments, AUTHORITIES.finance.readFinance],
    },
    {
      label: "contactUs",
      href: SUPPORT_WHATSAPP_URL,
      icon: MessageCircle,
      isExternal: true,
    },
  ],
};

export const studentNavConfig: NavConfig = {
  primaryLink: {
    label: "Home",
    href: "/student-dashboard",
  },
  sidebarNav: [
    {
      label: "Home",
      href: "/student-dashboard",
      icon: House,
    },

    {
      label: "myCourses",
      href: "/student-dashboard/courses",
      icon: BookOpen,
    },
    {
      label: "exploreCourses",
      mobileLabel: "explore",
      href: "/student-dashboard/courses/explore",
      icon: Compass,
    },
    {
      label: "Exams",
      href: "/student-dashboard/exams",
      icon: FileQuestion,
    },
    {
      label: "wallet",
      href: "/student-dashboard/wallet",
      icon: CreditCard,
    },
    {
      label: "orders",
      href: "/student-dashboard/orders",
      icon: ShoppingBag,
    },
    {
      label: "contactUs",
      href: SUPPORT_WHATSAPP_URL,
      icon: MessageCircle,
      isExternal: true,
    },
  ],
};

export const studentNavbarLinks = [
  { label: "Home", href: "/student-dashboard" },
  { label: "myCourses", href: "/student-dashboard/courses" },
  { label: "exploreCourses", href: "/student-dashboard/courses/explore" },
  { label: "Exams", href: "/student-dashboard/exams" },
  { label: "wallet", href: "/student-dashboard/wallet" },
  { label: "orders", href: "/student-dashboard/orders" },
  { label: "contactUs", href: SUPPORT_WHATSAPP_URL, isExternal: true },
];
