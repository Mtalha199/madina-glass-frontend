"use client";
import React, { useEffect, useRef, useState, useMemo } from "react";
import Link from "next/link";
import BrandLogo from "@/components/brand/BrandLogo";
import { usePathname } from "next/navigation";
import { useSidebar } from "../context/SidebarContext";
import {
  ChevronDownIcon,
  GridIcon,
  HorizontaLDots,
  GroupIcon,
  UserCircleIcon,
  DocsIcon,
  BoxCubeIcon,
  CrmIcon,
  FileIcon,
  LockIcon,
  PageIcon,
  PlugInIcon,
  DollarLineIcon,
} from "../icons/index";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import PermissionWrapper from "@/components/permissions/PermissionWrapper";
import LogoutConfirmModal from "@/components/common/LogoutConfirmModal";

type NavItem = {
  name: string;
  icon: React.ReactNode;
  path?: string;
  permission?: string | string[];
  requireAny?: boolean;
  subItems?: {
    name: string;
    path: string;
    permission?: string | string[];
    requireAny?: boolean;
    pro?: boolean;
    new?: boolean
  }[];
};

type OpenSubmenu = {
  type: "main";
  index: number;
} | null;

type NavSection = { title: string; items: NavItem[] };

// The shop runs two businesses, so aluminium and glass each get their own
// section (aluminium first). Order inside a section follows the daily work: sell first, then
// stock, then setup.
const navSections: NavSection[] = [
  {
    title: "Main",
    items: [{ icon: <GridIcon />, name: "Dashboard", path: "/admin/dashboard" }],
  },
  {
    title: "Roznamcha",
    items: [
      {
        icon: <DollarLineIcon />,
        name: "Roznamcha",
        permission: "roznamcha.view",
        subItems: [
          { name: "Dashboard", path: "/admin/roznamcha", permission: "roznamcha.view" },
          { name: "Add Transaction", path: "/admin/roznamcha/new", permission: "roznamcha.create" },
          { name: "Daily Register", path: "/admin/roznamcha/register", permission: "roznamcha.view" },
          { name: "Expenses", path: "/admin/roznamcha/expenses", permission: "roznamcha.view" },
          { name: "Expense Categories", path: "/admin/roznamcha/categories", permission: "roznamcha.view" },
          { name: "Cash & Bank", path: "/admin/roznamcha/accounts", permission: "roznamcha.view" },
          { name: "Party Ledger", path: "/admin/roznamcha/parties", permission: "roznamcha.view" },
          { name: "Reports", path: "/admin/roznamcha/reports", permission: "roznamcha.view" },
          { name: "Manage Roznamchas", path: "/admin/roznamcha/manage", permission: "roznamcha.manage" },
        ],
      },
    ],
  },
  {
    title: "Aluminium",
    items: [
      { icon: <FileIcon />, name: "Quotations", path: "/admin/aluminium/invoices" },
      { icon: <BoxCubeIcon />, name: "Aluminium Stock", path: "/admin/aluminium/stock" },
      {
        icon: <PlugInIcon />,
        name: "Aluminium Setup",
        subItems: [
          { name: "Companies & Profiles", path: "/admin/aluminium/companies" },
          { name: "Window Types", path: "/admin/aluminium/window-types" },
          { name: "Quotation Settings", path: "/admin/aluminium/quotation-settings" },
        ],
      },
    ],
  },
  {
    title: "Glass",
    items: [
      {
        icon: <CrmIcon />,
        name: "Glass Invoices",
        permission: "invoice.view",
        subItems: [
          { name: "All Invoices", path: "/admin/invoice", permission: "invoice.view" },
          { name: "Customer Invoices", path: "/admin/invoice/customer", permission: "invoice.view" },
          { name: "Walk-In Invoices", path: "/admin/invoice/walkin", permission: "invoice.view" },
        ],
      },
      { icon: <DocsIcon />, name: "Glass Estimates", path: "/admin/estimate" },
      { icon: <DollarLineIcon />, name: "Glass Rates", path: "/admin/glass-rates", permission: "glassRate.manage" },
    ],
  },
  {
    title: "People",
    items: [
      {
        icon: <UserCircleIcon />,
        name: "Customers",
        permission: "user.view",
        subItems: [
          { name: "All Customers", path: "/admin/users", permission: "user.view" },
          { name: "Permanent Customers", path: "/admin/users/permanent", permission: "user.view" },
          { name: "Walk-In Customers", path: "/admin/users/walkin", permission: "user.view" },
        ],
      },
      { icon: <GroupIcon />, name: "Teams", path: "/admin/teams", permission: "adminUser.view" },
      { icon: <LockIcon />, name: "Roles & Permissions", path: "/admin/dashboard/roles", permission: "role.view" },
    ],
  },
  {
    title: "Settings",
    items: [{ icon: <PageIcon />, name: "Terms & Conditions", path: "/admin/settings/terms" }],
  },
];

// Flat list: submenus are opened by their index in this list.
const navItems: NavItem[] = navSections.flatMap((section) => section.items);

// Account section icons as components
const ProfileIcon = () => (
  <svg
    className="w-5 h-5"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 3.5C7.30558 3.5 3.5 7.30558 3.5 12C3.5 14.1526 4.3002 16.1184 5.61936 17.616C6.17279 15.3096 8.24852 13.5955 10.7246 13.5955H13.2746C15.7509 13.5955 17.8268 15.31 18.38 17.6167C19.6996 16.119 20.5 14.153 20.5 12C20.5 7.30558 16.6944 3.5 12 3.5ZM17.0246 18.8566V18.8455C17.0246 16.7744 15.3457 15.0955 13.2746 15.0955H10.7246C8.65354 15.0955 6.97461 16.7744 6.97461 18.8455V18.856C8.38223 19.8895 10.1198 20.5 12 20.5C13.8798 20.5 15.6171 19.8898 17.0246 18.8566ZM2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12ZM11.9991 7.25C10.8847 7.25 9.98126 8.15342 9.98126 9.26784C9.98126 10.3823 10.8847 11.2857 11.9991 11.2857C13.1135 11.2857 14.0169 10.3823 14.0169 9.26784C14.0169 8.15342 13.1135 7.25 11.9991 7.25ZM8.48126 9.26784C8.48126 7.32499 10.0563 5.75 11.9991 5.75C13.9419 5.75 15.5169 7.32499 15.5169 9.26784C15.5169 11.2107 13.9419 12.7857 11.9991 12.7857C10.0563 12.7857 8.48126 11.2107 8.48126 9.26784Z"
      fill="currentColor"
    />
  </svg>
);

const SettingsIcon = () => (
  <svg
    className="w-5 h-5"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M10.4858 3.5L13.5182 3.5C13.9233 3.5 14.2518 3.82851 14.2518 4.23377C14.2518 5.9529 16.1129 7.02795 17.602 6.1682C17.9528 5.96567 18.4014 6.08586 18.6039 6.43667L20.1203 9.0631C20.3229 9.41407 20.2027 9.86286 19.8517 10.0655C18.3625 10.9253 18.3625 13.0747 19.8517 13.9345C20.2026 14.1372 20.3229 14.5859 20.1203 14.9369L18.6039 17.5634C18.4013 17.9142 17.9528 18.0344 17.602 17.8318C16.1129 16.9721 14.2518 18.0471 14.2518 19.7663C14.2518 20.1715 13.9233 20.5 13.5182 20.5H10.4858C10.0804 20.5 9.75182 20.1714 9.75182 19.766C9.75182 18.0461 7.88983 16.9717 6.40067 17.8314C6.04945 18.0342 5.60037 17.9139 5.39767 17.5628L3.88167 14.937C3.67903 14.586 3.79928 14.1372 4.15026 13.9346C5.63949 13.0748 5.63946 10.9253 4.15025 10.0655C3.79926 9.86282 3.67901 9.41401 3.88165 9.06303L5.39764 6.43725C5.60034 6.08617 6.04943 5.96581 6.40065 6.16858C7.88982 7.02836 9.75182 5.9539 9.75182 4.23399C9.75182 3.82862 10.0804 3.5 10.4858 3.5ZM13.5182 2L10.4858 2C9.25201 2 8.25182 3.00019 8.25182 4.23399C8.25182 4.79884 7.64013 5.15215 7.15065 4.86955C6.08213 4.25263 4.71559 4.61859 4.0986 5.68725L2.58261 8.31303C1.96575 9.38146 2.33183 10.7477 3.40025 11.3645C3.88948 11.647 3.88947 12.3531 3.40026 12.6355C2.33184 13.2524 1.96578 14.6186 2.58263 15.687L4.09863 18.3128C4.71562 19.3814 6.08215 19.7474 7.15067 19.1305C7.64015 18.8479 8.25182 19.2012 8.25182 19.766C8.25182 20.9998 9.25201 22 10.4858 22H13.5182C14.7519 22 15.7518 20.9998 15.7518 19.7663C15.7518 19.2015 16.3632 18.8487 16.852 19.1309C17.9202 19.7476 19.2862 19.3816 19.9029 18.3134L21.4193 15.6869C22.0361 14.6185 21.6701 13.2523 20.6017 12.6355C20.1125 12.3531 20.1125 11.647 20.6017 11.3645C21.6701 10.7477 22.0362 9.38152 21.4193 8.3131L19.903 5.68667C19.2862 4.61842 17.9202 4.25241 16.852 4.86917C16.3632 5.15138 15.7518 4.79856 15.7518 4.23377C15.7518 3.00024 14.7519 2 13.5182 2ZM9.6659 11.9999C9.6659 10.7103 10.7113 9.66493 12.0009 9.66493C13.2905 9.66493 14.3359 10.7103 14.3359 11.9999C14.3359 13.2895 13.2905 14.3349 12.0009 14.3349C10.7113 14.3349 9.6659 13.2895 9.6659 11.9999ZM12.0009 8.16493C9.88289 8.16493 8.1659 9.88191 8.1659 11.9999C8.1659 14.1179 9.88289 15.8349 12.0009 15.8349C14.1189 15.8349 15.8359 14.1179 15.8359 11.9999C15.8359 9.88191 14.1189 8.16493 12.0009 8.16493Z"
      fill="currentColor"
    />
  </svg>
);


const LogoutIcon = () => (
  <svg
    className="w-5 h-5"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M15.1007 19.247C14.6865 19.247 14.3507 18.9112 14.3507 18.497L14.3507 14.245H12.8507V18.497C12.8507 19.7396 13.8581 20.747 15.1007 20.747H18.5007C19.7434 20.747 20.7507 19.7396 20.7507 18.497L20.7507 5.49609C20.7507 4.25345 19.7433 3.24609 18.5007 3.24609H15.1007C13.8581 3.24609 12.8507 4.25345 12.8507 5.49609V9.74501L14.3507 9.74501V5.49609C14.3507 5.08188 14.6865 4.74609 15.1007 4.74609L18.5007 4.74609C18.9149 4.74609 19.2507 5.08188 19.2507 5.49609L19.2507 18.497C19.2507 18.9112 18.9149 19.247 18.5007 19.247H15.1007ZM3.25073 11.9984C3.25073 12.2144 3.34204 12.4091 3.48817 12.546L8.09483 17.1556C8.38763 17.4485 8.86251 17.4487 9.15549 17.1559C9.44848 16.8631 9.44863 16.3882 9.15583 16.0952L5.81116 12.7484L16.0007 12.7484C16.4149 12.7484 16.7507 12.4127 16.7507 11.9984C16.7507 11.5842 16.4149 11.2484 16.0007 11.2484L5.81528 11.2484L9.15585 7.90554C9.44864 7.61255 9.44847 7.13767 9.15547 6.84488C8.86248 6.55209 8.3876 6.55226 8.09481 6.84525L3.52309 11.4202C3.35673 11.5577 3.25073 11.7657 3.25073 11.9984Z"
      fill="currentColor"
    />
  </svg>
);

const accountItems: NavItem[] = [
  {
    icon: <ProfileIcon />,
    name: "Edit profile",
    path: "/admin/profile",
  },
  {
    icon: <SettingsIcon />,
    name: "Account settings",
    path: "/admin/profile/settings",
  },
];


const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const pathname = usePathname();
  const { logout } = useAuth();
  const router = useRouter();

  const renderMenuItems = (
    items: NavItem[],
    menuType: "main",
    startIndex = 0
  ) => (
    <ul className="flex flex-col gap-1">
      {items.map((nav, localIndex) => {
        const index = startIndex + localIndex;
        const navItemContent = (
          <li key={nav.name}>
            {nav.subItems ? (
              <button
                onClick={() => handleSubmenuToggle(index, menuType)}
                className={`menu-item group  ${hasActiveSubItem(nav)
                  ? "menu-item-active"
                  : "menu-item-inactive"
                  } cursor-pointer ${!isExpanded && !isHovered
                    ? "lg:justify-center"
                    : "lg:justify-start"
                  }`}
              >
                <span
                  className={` ${hasActiveSubItem(nav)
                    ? "menu-item-icon-active"
                    : "menu-item-icon-inactive"
                    }`}
                >
                  {nav.icon}
                </span>
                {(isExpanded || isHovered || isMobileOpen) && (
                  <span className={`menu-item-text`}>{nav.name}</span>
                )}
                {(isExpanded || isHovered || isMobileOpen) && (
                  <ChevronDownIcon
                    className={`ml-auto w-5 h-5 ${openSubmenu?.type === menuType &&
                      openSubmenu?.index === index
                      ? "rotate-180 text-brand-500"
                      : ""
                      }`}
                  />
                )}
              </button>
            ) : (
              nav.path && (
                <Link
                  href={nav.path}
                  className={`menu-item group ${isActive(nav.path) ? "menu-item-active" : "menu-item-inactive"
                    }`}
                >
                  <span
                    className={`${isActive(nav.path)
                      ? "menu-item-icon-active"
                      : "menu-item-icon-inactive"
                      }`}
                  >
                    {nav.icon}
                  </span>
                  {(isExpanded || isHovered || isMobileOpen) && (
                    <span className={`menu-item-text`}>{nav.name}</span>
                  )}
                </Link>
              )
            )}
            {nav.subItems && (isExpanded || isHovered || isMobileOpen) && (
              <div
                ref={(el) => {
                  subMenuRefs.current[`${menuType}-${index}`] = el;
                }}
                className="overflow-hidden"
                style={{
                  height:
                    openSubmenu?.type === menuType && openSubmenu?.index === index
                      ? `${subMenuHeight[`${menuType}-${index}`]}px`
                      : "0px",
                }}
              >
                <ul className="mt-2 space-y-1 ml-9">
                  {nav.subItems.map((subItem) => {
                    const subItemContent = (
                      <li key={subItem.name}>
                        <Link
                          href={subItem.path}
                          className={`menu-dropdown-item ${isActive(subItem.path)
                            ? "menu-dropdown-item-active"
                            : "menu-dropdown-item-inactive"
                            }`}
                        >
                          {subItem.name}
                          <span className="flex items-center gap-1 ml-auto">
                            {subItem.new && (
                              <span
                                className={`ml-auto ${isActive(subItem.path)
                                  ? "menu-dropdown-badge-active"
                                  : "menu-dropdown-badge-inactive"
                                  } menu-dropdown-badge `}
                              >
                                new
                              </span>
                            )}
                            {subItem.pro && (
                              <span
                                className={`ml-auto ${isActive(subItem.path)
                                  ? "menu-dropdown-badge-active"
                                  : "menu-dropdown-badge-inactive"
                                  } menu-dropdown-badge `}
                              >
                                pro
                              </span>
                            )}
                          </span>
                        </Link>
                      </li>
                    );

                    // Wrap subItem with PermissionWrapper if permission is specified
                    if (subItem.permission) {
                      return (
                        <PermissionWrapper
                          key={subItem.name}
                          permissions={subItem.permission}
                          requireAny={subItem.requireAny}
                        >
                          {subItemContent}
                        </PermissionWrapper>
                      );
                    }

                    return subItemContent;
                  })}
                </ul>
              </div>
            )}
          </li>
        );

        // Wrap nav item with PermissionWrapper if permission is specified
        if (nav.permission) {
          return (
            <PermissionWrapper
              key={nav.name}
              permissions={nav.permission}
              requireAny={nav.requireAny}
            >
              {navItemContent}
            </PermissionWrapper>
          );
        }

        return navItemContent;
      })}
    </ul>
  );

  const [openSubmenu, setOpenSubmenu] = useState<OpenSubmenu>(null);
  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>(
    {}
  );
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const isManualToggleRef = useRef(false);

  function isActive(path: string) {
    // Exact match
    if (path === pathname) return true;

    // For admin dashboard path, only match exactly
    if (path === "/admin/dashboard") {
      return pathname === "/admin/dashboard" || pathname === "/admin/dashboard/";
    }

    // For admin profile path, only match exactly (not as prefix for /admin/profile/settings)
    if (path === "/admin/profile") {
      return pathname === "/admin/profile" || pathname === "/admin/profile/";
    }

    // A more specific sidebar destination owns its descendants. For example,
    // /admin/aluminium/companies belongs to Aluminium Setup, not Inventory.
    const hasMoreSpecificMatch = navItems.some((item) =>
      [item.path, ...(item.subItems?.map((subItem) => subItem.path) || [])].some(
        (candidate) => candidate && candidate !== path && candidate.startsWith(path + "/") &&
          (pathname === candidate || pathname.startsWith(candidate + "/"))
      )
    );
    if (hasMoreSpecificMatch) return false;

    // Check if pathname starts with the nav path and the next character is / or end of string
    // This ensures /admin/invoice matches /admin/invoice/1 but not /admin/invoice-something
    return pathname.startsWith(path + "/") || pathname === path;
  }

  // Check if any sub-item of a nav item is active
  function hasActiveSubItem(nav: NavItem): boolean {
    if (!nav.subItems) return false;
    return nav.subItems.some((subItem) => isActive(subItem.path));
  }

  // Compute the matched submenu based on current pathname
  function getMatchedSubmenu(): OpenSubmenu {
    let result: OpenSubmenu = null;

    ["main"].forEach((menuType) => {
      const items = navItems;
      items.forEach((nav, index) => {
        if (nav.subItems) {
          nav.subItems.forEach((subItem) => {
            if (isActive(subItem.path)) {
              result = {
                type: menuType as "main",
                index,
              };
            }
          });
        }
      });
    });

    return result;
  }

  const matchedSubmenu = useMemo(() => getMatchedSubmenu(), [pathname]);

  // Update state when matched submenu changes - auto-open if sub-item is active
  useEffect(() => {
    // Only auto-open if not a manual toggle and a sub-item is active
    if (!isManualToggleRef.current && matchedSubmenu !== null) {
      setOpenSubmenu((prev) => {
        // Only update if the value is actually different
        if (
          prev === null ||
          prev.type !== matchedSubmenu.type ||
          prev.index !== matchedSubmenu.index
        ) {
          return matchedSubmenu;
        }
        return prev; // Return previous state to prevent unnecessary re-render
      });
    }
    // Reset the manual toggle flag
    if (isManualToggleRef.current) {
      const timer = setTimeout(() => {
        isManualToggleRef.current = false;
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [matchedSubmenu]);

  useEffect(() => {
    // Set the height of the submenu items when the submenu is opened
    if (openSubmenu !== null) {
      const key = `${openSubmenu.type}-${openSubmenu.index}`;
      if (subMenuRefs.current[key]) {
        setSubMenuHeight((prevHeights) => ({
          ...prevHeights,
          [key]: subMenuRefs.current[key]?.scrollHeight || 0,
        }));
      }
    }
  }, [openSubmenu]);

  const handleSubmenuToggle = (index: number, menuType: "main") => {
    isManualToggleRef.current = true; // Mark as manual toggle
    setOpenSubmenu((prevOpenSubmenu) => {
      // If clicking the same submenu that's already open, close it
      // But only if no sub-item is currently active
      if (
        prevOpenSubmenu &&
        prevOpenSubmenu.type === menuType &&
        prevOpenSubmenu.index === index
      ) {
        // Check if any sub-item is active - if so, don't close
        const navItem = navItems[index];
        if (navItem.subItems && hasActiveSubItem(navItem)) {
          return prevOpenSubmenu; // Keep it open if a sub-item is active
        }
        return null; // Close if no sub-item is active
      }
      // Open the clicked submenu
      return { type: menuType, index };
    });
  };

  function handleLogoutClick() {
    setShowLogoutModal(true);
  }

  function handleLogoutConfirm() {
    logout();
    setShowLogoutModal(false);
    router.push("/admin/auth/signin");
  }

  return (
    <aside
      className={`fixed mt-16 flex flex-col lg:mt-0 h-[calc(100vh-4rem)] lg:h-screen top-0 px-5 left-0 bg-white dark:bg-gray-900 dark:border-gray-800 text-gray-900 z-50 border-r border-gray-200 
        ${isExpanded || isMobileOpen
          ? "w-[290px]"
          : isHovered
            ? "w-[290px]"
            : "w-[90px]"
        }
        ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`pb-6 pt-5 flex shrink-0 ${!isExpanded && !isHovered ? "lg:justify-center" : "justify-start"
          }`}
      >
        <Link href="/admin/dashboard">
          {isExpanded || isHovered || isMobileOpen ? (
            <BrandLogo size={44} />
          ) : (
            <BrandLogo variant="mark" size={34} />
          )}
        </Link>
      </div>
      <div className="flex flex-col overflow-y-auto overflow-x-hidden duration-300 ease-linear no-scrollbar flex-1 min-h-0">
        <nav className="mb-6">
          <div className="flex flex-col gap-5">
            {navSections.map((section, sectionIndex) => {
              const startIndex = navSections.slice(0, sectionIndex).reduce((sum, s) => sum + s.items.length, 0);
              const heading = (
                <h2
                  className={`mb-2 flex px-3 text-xs font-medium uppercase tracking-wider text-gray-400 ${!isExpanded && !isHovered && !isMobileOpen ? "lg:justify-center lg:px-0" : "justify-start"}`}
                >
                  {isExpanded || isHovered || isMobileOpen ? section.title : <HorizontaLDots className="size-6" />}
                </h2>
              );
              // Hide a section heading when every item in it needs a permission
              // the user may not have; it shows if they have any of them.
              const permissions = section.items.every((item) => item.permission)
                ? section.items.flatMap((item) => ([] as string[]).concat(item.permission as string | string[]))
                : null;
              return (
                <div key={section.title}>
                  {permissions ? (
                    <PermissionWrapper permissions={permissions} requireAny>
                      {heading}
                    </PermissionWrapper>
                  ) : heading}
                  {renderMenuItems(section.items, "main", startIndex)}
                </div>
              );
            })}
          </div>
        </nav>

        {/* Account Section */}
        <nav className="pt-5 border-t border-gray-200 dark:border-gray-800">
          <div className="flex flex-col">
            <h2 className={`mb-2 flex px-3 text-xs font-medium uppercase tracking-wider text-gray-400 ${!isExpanded && !isHovered && !isMobileOpen ? "lg:justify-center lg:px-0" : "justify-start"}`}>
              {isExpanded || isHovered || isMobileOpen ? "Account" : <HorizontaLDots className="size-6" />}
            </h2>
            <ul className="flex flex-col gap-1">
              {accountItems.map((item) => (
                <li key={item.name}>
                  {item.path && (
                    <Link
                      href={item.path}
                      className={`menu-item group ${isActive(item.path) ? "menu-item-active" : "menu-item-inactive"
                        }`}
                    >
                      <span
                        className={`${isActive(item.path)
                          ? "menu-item-icon-active"
                          : "menu-item-icon-inactive"
                          }`}
                      >
                        {item.icon}
                      </span>
                      {(isExpanded || isHovered || isMobileOpen) && (
                        <span className="menu-item-text">{item.name}</span>
                      )}
                    </Link>
                  )}
                </li>
              ))}
              {/* Sign out button */}
              <li>
                <button
                  onClick={handleLogoutClick}
                  className={`menu-item mb-10 group menu-item-inactive w-full ${!isExpanded && !isHovered
                    ? "lg:justify-center"
                    : "lg:justify-start"
                    }`}
                >
                  <span className="menu-item-icon-inactive">
                    <LogoutIcon />
                  </span>
                  {(isExpanded || isHovered || isMobileOpen) && (
                    <span className="menu-item-text">Sign out</span>
                  )}
                </button>
              </li>
            </ul>
          </div>
        </nav>
      </div>
      <LogoutConfirmModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={handleLogoutConfirm}
      />
    </aside>
  );
};

export default AppSidebar;
