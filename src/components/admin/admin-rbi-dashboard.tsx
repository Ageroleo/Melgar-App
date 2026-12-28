'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Clock,
  Download,
  Home,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  exportRbiCsvAction,
  verifyHouseholdAction,
} from '@/app/actions/rbi-health';
import {
  BARANGAY_SITIOS,
  compareSitios,
  HOUSING_TYPE_META,
} from '@/lib/constants/barangay';
import type {
  HouseholdWithMembers,
  RbiSitioSummary,
  RbiVerificationStatus,
} from '@/types/database';
import { calculateAge, cn, toCsvString } from '@/lib/utils';

type SectorFilter =
  | 'all'
  | 'senior'
  | 'pwd'
  | 'solo_parent'
  | 'pregnant'
  | 'osy'
  | '4ps';

interface AdminRbiDashboardProps {
  initialHouseholds: HouseholdWithMembers[];
  sitioSummaries: RbiSitioSummary[];
  canVerifyAndExport: boolean;
  isLive: boolean;
}

function downloadCsv(csv: string, fileName: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function AdminRbiDashboard({
  initialHouseholds,
  sitioSummaries,
  canVerifyAndExport,
  isLive,
}: AdminRbiDashboardProps) {
  const [households, setHouseholds] =
    useState<HouseholdWithMembers[]>(initialHouseholds);
  const [sitioFilter, setSitioFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sectorFilter, setSectorFilter] = useState<SectorFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Compute Sitio breakdown from RPC summary or live household rows
  const breakdownBySitio = useMemo(() => {
    const map = new Map<string, RbiSitioSummary>();
    for (const s of BARANGAY_SITIOS) {
      map.set(s, {
        sitio: s,
        households_count: 0,
        verified_households_count: 0,
        four_ps_count: 0,
        residents_count: 0,
        seniors_count: 0,
        pwd_count: 0,
        solo_parents_count: 0,
        pregnant_lactating_count: 0,
        osy_count: 0,
      });
    }

    if (sitioSummaries.length > 0) {
      for (const row of sitioSummaries) {
        map.set(row.sitio, {
          sitio: row.sitio,
          households_count: Number(row.households_count),
          verified_households_count: Number(row.verified_households_count),
          four_ps_count: Number(row.four_ps_count),
          residents_count: Number(row.residents_count),
          seniors_count: Number(row.seniors_count),
          pwd_count: Number(row.pwd_count),
          solo_parents_count: Number(row.solo_parents_count),
          pregnant_lactating_count: Number(row.pregnant_lactating_count),
          osy_count: Number(row.osy_count),
        });
      }
      return Array.from(map.values());
    }

    for (const hh of households) {
      const entry = map.get(hh.sitio) ?? {
        sitio: hh.sitio,
        households_count: 0,
        verified_households_count: 0,
        four_ps_count: 0,
        residents_count: 0,
        seniors_count: 0,
        pwd_count: 0,
        solo_parents_count: 0,
        pregnant_lactating_count: 0,
        osy_count: 0,
      };
      entry.households_count += 1;
      if (hh.verification_status === 'verified') {
        entry.verified_households_count += 1;
      }
      if (hh.is_4ps_beneficiary) entry.four_ps_count += 1;
      for (const m of hh.members) {
        entry.residents_count += 1;
        if (m.is_senior_citizen) entry.seniors_count += 1;
        if (m.is_pwd) entry.pwd_count += 1;
        if (m.is_solo_parent) entry.solo_parents_count += 1;
        if (m.is_pregnant_lactating) entry.pregnant_lactating_count += 1;
        if (m.is_out_of_school_youth) entry.osy_count += 1;
      }
      map.set(hh.sitio, entry);
    }

    return Array.from(map.values());
  }, [households, sitioSummaries]);

  const totals = useMemo(() => {
    return breakdownBySitio.reduce(
      (acc, row) => ({
        households: acc.households + row.households_count,
        verified: acc.verified + row.verified_households_count,
        residents: acc.residents + row.residents_count,
        seniors: acc.seniors + row.seniors_count,
        pwd: acc.pwd + row.pwd_count,
        soloParents: acc.soloParents + row.solo_parents_count,
        pregnant: acc.pregnant + row.pregnant_lactating_count,
        fourPs: acc.fourPs + row.four_ps_count,
        osy: acc.osy + row.osy_count,
      }),
      {
        households: 0,
        verified: 0,
        residents: 0,
        seniors: 0,
        pwd: 0,
        soloParents: 0,
        pregnant: 0,
        fourPs: 0,
        osy: 0,
      }
    );
  }, [breakdownBySitio]);

  const filteredHouseholds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return households
      .filter((hh) => {
        if (sitioFilter !== 'all' && hh.sitio !== sitioFilter) return false;
        if (statusFilter !== 'all' && hh.verification_status !== statusFilter) {
          return false;
        }

        if (sectorFilter === '4ps' && !hh.is_4ps_beneficiary) return false;
        if (
          sectorFilter === 'senior' &&
          !hh.members.some((m) => m.is_senior_citizen)
        ) {
          return false;
        }
        if (sectorFilter === 'pwd' && !hh.members.some((m) => m.is_pwd)) {
          return false;
        }
        if (
          sectorFilter === 'solo_parent' &&
          !hh.members.some((m) => m.is_solo_parent)
        ) {
          return false;
        }
        if (
          sectorFilter === 'pregnant' &&
          !hh.members.some((m) => m.is_pregnant_lactating)
        ) {
          return false;
        }
        if (
          sectorFilter === 'osy' &&
          !hh.members.some((m) => m.is_out_of_school_youth)
        ) {
          return false;
        }

        if (!q) return true;
        const headName = hh.head?.full_name?.toLowerCase() ?? '';
        const memberMatch = hh.members.some((m) =>
          m.full_name.toLowerCase().includes(q)
        );
        return (
          headName.includes(q) ||
          hh.house_number_street.toLowerCase().includes(q) ||
          hh.sitio.toLowerCase().includes(q) ||
          memberMatch
        );
      })
      .sort((a, b) => compareSitios(a.sitio, b.sitio));
  }, [households, sitioFilter, statusFilter, sectorFilter, searchQuery]);

  function handleToggleVerify(
    hh: HouseholdWithMembers,
    nextStatus: RbiVerificationStatus
  ) {
    setErrorMsg(null);
    if (!isLive) {
      setHouseholds((prev) =>
        prev.map((item) =>
          item.id === hh.id
            ? { ...item, verification_status: nextStatus }
            : item
        )
      );
      return;
    }

    startTransition(async () => {
      const res = await verifyHouseholdAction(hh.id, nextStatus);
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      setHouseholds((prev) =>
        prev.map((item) =>
          item.id === hh.id
            ? { ...item, verification_status: nextStatus }
            : item
        )
      );
    });
  }

  function handleExportMasterlist() {
    setErrorMsg(null);
    if (!isLive) {
      const rows: Array<Array<string | number>> = [];
      for (const hh of filteredHouseholds) {
        for (const m of hh.members) {
          rows.push([
            hh.sitio,
            hh.head?.full_name ?? 'Head',
            hh.house_number_street,
            hh.is_4ps_beneficiary ? 'Yes' : 'No',
            hh.verification_status,
            m.full_name,
            m.relationship_to_head,
            calculateAge(m.birthdate) ?? '',
            m.is_senior_citizen ? 'Yes' : 'No',
            m.is_pwd ? 'Yes' : 'No',
            m.is_solo_parent ? 'Yes' : 'No',
            m.is_pregnant_lactating ? 'Yes' : 'No',
          ]);
        }
      }
      const csv = toCsvString(
        [
          'Sitio',
          'Household Head',
          'Address',
          '4Ps',
          'RBI Status',
          'Member',
          'Relationship',
          'Age',
          'Senior',
          'PWD',
          'Solo Parent',
          'Pregnant/Lactating',
        ],
        rows
      );
      downloadCsv(
        csv,
        `barangay-rbi-masterlist-${new Date().toISOString().split('T')[0]}.csv`
      );
      return;
    }

    startTransition(async () => {
      const res = await exportRbiCsvAction();
      if (res.error || !res.csv || !res.fileName) {
        setErrorMsg(res.error || 'Could not export RBI CSV masterlist.');
        return;
      }
      downloadCsv(res.csv, res.fileName);
    });
  }

  return (
    <div className="space-y-6">
      {/* Barangay-Wide Census & Vulnerability Metric Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/75 p-3.5">
          <p className="text-xs font-semibold text-[#1D4ED8]">Households</p>
          <p className="mt-1 text-2xl font-extrabold text-[#0F172A] tabular-nums">
            {totals.households}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {totals.verified} verified
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/85 bg-white p-3.5">
          <p className="text-xs font-semibold text-slate-500">Residents</p>
          <p className="mt-1 text-2xl font-extrabold text-[#0F172A] tabular-nums">
            {totals.residents}
          </p>
          <p className="text-xs text-slate-500">Indexed in RBI</p>
        </div>

        <div className="rounded-xl border border-sky-200/90 bg-sky-50/70 p-3.5">
          <p className="text-xs font-semibold text-sky-800">Seniors (60+)</p>
          <p className="mt-1 text-2xl font-extrabold text-sky-950 tabular-nums">
            {totals.seniors}
          </p>
          <p className="text-xs text-sky-700">BDRRMC priority</p>
        </div>

        <div className="rounded-xl border border-indigo-200/90 bg-indigo-50/70 p-3.5">
          <p className="text-xs font-semibold text-indigo-700">PWDs</p>
          <p className="mt-1 text-2xl font-extrabold text-indigo-950 tabular-nums">
            {totals.pwd}
          </p>
          <p className="text-xs text-indigo-700">Rescue support</p>
        </div>

        <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5">
          <p className="text-xs font-semibold text-amber-800">Solo Parents</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-950 tabular-nums">
            {totals.soloParents}
          </p>
          <p className="text-xs text-amber-700">Social welfare</p>
        </div>

        <div className="rounded-xl border border-pink-200/90 bg-pink-50/70 p-3.5">
          <p className="text-xs font-semibold text-pink-700">Pregnant / Lac.</p>
          <p className="mt-1 text-2xl font-extrabold text-pink-950 tabular-nums">
            {totals.pregnant}
          </p>
          <p className="text-xs text-pink-700">BHS maternal</p>
        </div>

        <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/70 p-3.5">
          <p className="text-xs font-semibold text-emerald-700">4Ps HHs</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-950 tabular-nums">
            {totals.fourPs}
          </p>
          <p className="text-xs text-emerald-700">DSWD Ayuda</p>
        </div>
      </section>

      {/* Sitio Demographic Breakdown Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Sitio Demographic &amp; Vulnerability Breakdown
            </h2>
            <p className="text-xs text-slate-500">
              Calamity rescue prioritization and Ayuda allocation summary by
              Sitio.
            </p>
          </div>
          {canVerifyAndExport && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleExportMasterlist}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#2563EB] disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Export RBI Masterlist CSV
            </button>
          )}
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="RBI demographic breakdown by Sitio"
          className="overflow-x-auto overscroll-x-contain"
        >
          <table className="w-full min-w-[680px] text-left text-xs">
            <caption className="sr-only">
              Registry of Barangay Inhabitants Demographic Breakdown by Sitio
            </caption>
            <thead className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5">Sitio</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right">Households</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right">Residents</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right">Seniors</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right">PWDs</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right">Solo Parents</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right">Pregnant/Lac.</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right">OSY</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-right">4Ps HHs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {breakdownBySitio.map((row) => (
                <tr
                  key={row.sitio}
                  className="transition-colors hover:bg-[#EFF6FF]/40"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-bold text-[#0F172A]">
                    {row.sitio}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-[#0F172A]">
                    {row.households_count}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right text-slate-700">
                    {row.residents_count}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-sky-800">
                    {row.seniors_count}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-indigo-700">
                    {row.pwd_count}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right text-amber-800">
                    {row.solo_parents_count}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right text-pink-700">
                    {row.pregnant_lactating_count}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right text-violet-700">
                    {row.osy_count}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-emerald-700">
                    {row.four_ps_count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Searchable Household Table */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Registered Household Profiles ({filteredHouseholds.length})
            </h2>
            <p className="text-xs text-slate-500">
              {canVerifyAndExport
                ? 'Verify household census records by Sitio and inspect priority vulnerability flags.'
                : 'Read-only outreach view showing households flagged for Barangay Health Station outreach.'}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#3B82F6]" />
            <select
              aria-label="Filter households by Sitio"
              value={sitioFilter}
              onChange={(e) => setSitioFilter(e.target.value)}
              className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-8 text-xs font-semibold text-[#0F172A]"
            >
              <option value="all">All Sitios</option>
              {BARANGAY_SITIOS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">
              ▾
            </span>
          </div>

          <select
            aria-label="Filter households by verification status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
          >
            <option value="all">All Statuses</option>
            <option value="verified">Verified RBI</option>
            <option value="unverified">Pending Verification</option>
          </select>

          <select
            aria-label="Filter households by vulnerability sector"
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value as SectorFilter)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
          >
            <option value="all">All Sectors</option>
            <option value="senior">Has Senior Citizen</option>
            <option value="pwd">Has PWD</option>
            <option value="solo_parent">Has Solo Parent</option>
            <option value="pregnant">Has Pregnant/Lactating</option>
            <option value="osy">Has Out-of-School Youth</option>
            <option value="4ps">4Ps Beneficiary</option>
          </select>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search head, address, or member..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-[#0F172A]"
            />
          </div>
        </div>

        {/* Household Rows */}
        {filteredHouseholds.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No registered households match the current filters.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredHouseholds.map((hh) => {
              const isVerified = hh.verification_status === 'verified';
              const seniors = hh.members.filter((m) => m.is_senior_citizen).length;
              const pwds = hh.members.filter((m) => m.is_pwd).length;
              const pregnant = hh.members.filter((m) => m.is_pregnant_lactating).length;
              const solo = hh.members.filter((m) => m.is_solo_parent).length;
              const osy = hh.members.filter((m) => m.is_out_of_school_youth).length;

              return (
                <article
                  key={hh.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-xs font-bold text-[#1D4ED8]">
                        {hh.sitio}
                      </span>
                      {isVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          Verified RBI
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                          <Clock className="h-3.5 w-3.5" />
                          Unverified
                        </span>
                      )}
                      {hh.is_4ps_beneficiary && (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          4Ps Household
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-bold text-[#0F172A]">
                      {hh.head?.full_name || 'Household Head'}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Home className="h-3 w-3 text-[#3B82F6]" />
                        {hh.house_number_street}
                      </span>
                      <span>&middot; {HOUSING_TYPE_META[hh.housing_type]}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                        <Users className="h-3 w-3 text-[#3B82F6]" />
                        {hh.members.length} member
                        {hh.members.length === 1 ? '' : 's'}
                      </span>
                    </p>

                    {/* Vulnerability Flags Summary */}
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {seniors > 0 && (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-800">
                          Senior: {seniors}
                        </span>
                      )}
                      {pwds > 0 && (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                          PWD: {pwds}
                        </span>
                      )}
                      {solo > 0 && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                          Solo Parent: {solo}
                        </span>
                      )}
                      {pregnant > 0 && (
                        <span className="rounded-full bg-pink-50 px-2 py-0.5 text-xs font-bold text-pink-700">
                          Pregnant/Lac: {pregnant}
                        </span>
                      )}
                      {osy > 0 && (
                        <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-bold text-violet-700">
                          OSY: {osy}
                        </span>
                      )}
                    </div>
                  </div>

                  {canVerifyAndExport && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleToggleVerify(
                            hh,
                            isVerified ? 'unverified' : 'verified'
                          )
                        }
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-60',
                          isVerified
                            ? 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            : 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
                        )}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {isVerified ? 'Mark Unverified' : 'Verify RBI Record'}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
