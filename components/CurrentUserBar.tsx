"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  getMe,
  type CurrentUser,
} from "@/lib/auth";
import { canAccessCoreOps, canAccessInternalFinance } from "@/lib/ops-portal";
import MobileNavigation from "@/components/MobileNavigation";
import LogoutButton from "@/components/LogoutButton";
import OpsNotificationBell from "@/components/OpsNotificationBell";
import PartnerNotificationBell from "@/components/PartnerNotificationBell";

function getMode(pathname: string): "ops" | "hospital" | "clinic" {
  if (pathname.startsWith("/ops")) return "ops";
  if (pathname.startsWith("/hospital")) return "hospital";
  return "clinic";
}

function BrandBlock({ mode }: { mode: "ops" | "hospital" | "clinic" }) {
  const href =
    mode === "ops" ? "/ops/dashboard" : mode === "hospital" ? "/hospital" : "/dashboard";

  const subtitle =
    mode === "ops"
      ? "Operations Portal"
      : mode === "hospital"
        ? "Referral Tracking Portal"
        : "Clinic Portal";

  return (
    <Link href={href} className="flex items-center gap-3">
      <img
        src="/sentinel-logo.png"
        alt="Sentinel logo"
        className="h-10 w-10 rounded object-contain"
      />
      <div>
        <p className="text-sm font-semibold text-slate-950 leading-tight">
          Sentinel
        </p>
        <p className="text-xs text-slate-700 leading-tight">{subtitle}</p>
      </div>
    </Link>
  );
}

function OpsNav() {
  return (
    <nav className="flex flex-col items-start gap-3 text-sm font-medium text-slate-800 lg:flex-row lg:flex-wrap lg:items-center lg:gap-5">
      <Link href="/ops/dashboard" className="hover:text-slate-950 hover:underline">
        Ops Dashboard
      </Link>
      <Link href="/ops/referrals" className="hover:text-slate-950 hover:underline">
        Referrals
      </Link>
      <Link href="/ops/patients" className="hover:text-slate-950 hover:underline">
        Patients
      </Link>
      <Link href="/remidio-import" className="hover:text-slate-950 hover:underline">
        Remidio Import
      </Link>
      <Link href="/ops/hospitals" className="hover:text-slate-950 hover:underline">
        Hospitals
      </Link>
      <Link href="/ops/clinics" className="hover:text-slate-950 hover:underline">
        Clinics
      </Link>
      <Link href="/ops/payments" className="hover:text-slate-950 hover:underline">
        Payments
      </Link>
      <Link href="/ops/finance" className="hover:text-slate-950 hover:underline">
        Finance
      </Link>
      <Link href="/ops/distribution" className="hover:text-slate-950 hover:underline">
        Distribution
      </Link>
      <Link href="/ops/recalls" className="hover:text-slate-950 hover:underline">
        Recalls
      </Link>
      <Link href="/ops/patient-delivery" className="hover:text-slate-950 hover:underline">
        Patient Delivery
      </Link>
      <Link href="/ops/notifications" className="hover:text-slate-950 hover:underline">
        Notifications
      </Link>
      <Link href="/ops/audit" className="hover:text-slate-950 hover:underline">
        Audit Logs
      </Link>
      <Link href="/ops/admin" className="hover:text-slate-950 hover:underline">
        Admin
      </Link>
      <Link href="/dashboard" className="text-blue-700 hover:underline">
        Sentinel Clinic
      </Link>
    </nav>
  );
}

function ClinicNav({ user }: { user: CurrentUser }) {
  const isOps = canAccessCoreOps(user);

  return (
    <nav className="flex flex-col items-start gap-3 text-sm font-medium text-slate-800 lg:flex-row lg:flex-wrap lg:items-center lg:gap-5">
      <Link href="/dashboard" className="hover:text-slate-950 hover:underline">
        Clinic Dashboard
      </Link>
      <Link href="/patients" className="hover:text-slate-950 hover:underline">
        Clinic Patients
      </Link>
      <Link href="/retinal-assessments" className="hover:text-slate-950 hover:underline">
        Retinal Assessments
      </Link>
      <Link href="/remidio-import" className="hover:text-slate-950 hover:underline">
        Remidio Import
      </Link>
      {/*
      <Link href="/encounters" className="hover:text-slate-950 hover:underline">
        Encounters
      </Link>
      */}
      <Link href="/reports" className="hover:text-slate-950 hover:underline">
        Reports
      </Link>
      <Link href="/onward-referrals" className="hover:text-slate-950 hover:underline">
        Onward Referrals
      </Link>
      <Link href="/finance" className="hover:text-slate-950 hover:underline">
        Finance
      </Link>
      <Link href="/settings/profile" className="hover:text-slate-950 hover:underline">
        Professional Profile
      </Link>
      {user.roles?.some((role) => ["clinic_admin", "clinic_owner_optometrist"].includes(role)) ? (
        <Link href="/settings/staff" className="hover:text-slate-950 hover:underline">
          Staff & Permissions
        </Link>
      ) : null}

      {isOps || canAccessInternalFinance(user) ? (
        <Link
          href={isOps ? "/ops/dashboard" : "/ops/finance"}
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Back to Sentinel Ops
        </Link>
      ) : null}
    </nav>
  );
}

function HospitalNav() {
  return (
    <nav className="flex flex-col items-start gap-3 text-sm font-medium text-slate-800 lg:flex-row lg:flex-wrap lg:items-center lg:gap-5">
      <Link href="/hospital" className="hover:text-slate-950 hover:underline">
        Hospital Dashboard
      </Link>
      <Link href="/hospital/patients" className="hover:text-slate-950 hover:underline">
        Patients
      </Link>
      <Link href="/hospital/referrals/new" className="hover:text-slate-950 hover:underline">
        New Referral
      </Link>
      <Link href="/hospital/referrals" className="hover:text-slate-950 hover:underline">
        Referrals
      </Link>
      <Link href="/hospital/reports" className="hover:text-slate-950 hover:underline">
        Reports
      </Link>
      <Link href="/hospital/onward-referrals" className="hover:text-slate-950 hover:underline">
        Onward Referrals
      </Link>
      <Link href="/hospital/payouts" className="hover:text-slate-950 hover:underline">
        Payouts
      </Link>
      <Link href="/hospital/finance" className="hover:text-slate-950 hover:underline">
        Finance
      </Link>
    </nav>
  );
}

function Navigation({
  user,
  mode,
}: {
  user: CurrentUser;
  mode: "ops" | "hospital" | "clinic";
}) {
  if (mode === "ops") {
    if (canAccessCoreOps(user)) return <OpsNav />;
    if (canAccessInternalFinance(user)) {
      return <Link href="/ops/finance" className="text-sm font-medium hover:underline">Finance</Link>;
    }
    return null;
  }
  if (mode === "hospital") return <HospitalNav />;
  return <ClinicNav user={user} />;
}

export default function CurrentUserBar() {
  const pathname = usePathname();
  const mode = getMode(pathname);
  const isPatientReport = pathname === "/patient-report";

  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isPatientReport) return;
    async function loadUser() {
      try {
        const me = await getMe();
        setUser(me);
      } catch (error) {
        console.error("Failed to load current user:", error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, [isPatientReport]);

  if (isPatientReport) return null;
  const isOps = canAccessCoreOps(user);
  return (
    <header className="w-full border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 lg:flex-nowrap lg:gap-6 lg:px-6">
        <div className="flex min-w-0 items-center gap-8">
          <BrandBlock mode={mode} />
          {!loading && user ? <div className="hidden lg:block"><Navigation user={user} mode={mode} /></div> : null}
        </div>

        <div className="flex items-center gap-2 lg:gap-4">
          {!loading && isOps && mode === "ops" ? <OpsNotificationBell /> : null}
          {!loading && user && mode !== "ops" ? <PartnerNotificationBell /> : null}

          {!loading && !user ? (
            <Link
              href="/login"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50"
            >
              Sign in
            </Link>
          ) : null}

          {!loading && user ? (
            <>
              <div className="hidden text-right lg:block">
                <p className="text-sm font-semibold text-slate-950">
                  {user.username}
                </p>
                <p className="text-xs text-slate-700">
                  {mode === "ops"
                    ? "Sentinel Ops"
                    : mode === "hospital"
                      ? user.organization?.name || "Hospital Portal"
                      : user.organization?.name || "Clinic Portal"}
                </p>
                <p className="text-xs text-slate-600">
                  {user.roles?.length ? user.roles.join(", ") : "No role assigned"}
                </p>
              </div>

              <LogoutButton />
            </>
          ) : null}
        </div>
        {!loading && user && mode !== "ops" ? (
          <div className="w-full lg:hidden">
            <MobileNavigation label={mode === "clinic" ? "Clinic menu" : "Hospital menu"}>
              <Navigation user={user} mode={mode} />
            </MobileNavigation>
          </div>
        ) : null}
      </div>
    </header>
  );
}
