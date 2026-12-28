'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  CalendarRange,
  CheckCircle2,
  Coins,
  Download,
  FileBadge2,
  FileSpreadsheet,
  Loader2,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ModalDialog } from '@/components/ui/modal-dialog';
import {
  exportTreasuryCollectionsCsvAction,
  logCedulaCtcAction,
  recordBookingPaymentAction,
  recordCertificatePaymentAction,
} from '@/app/actions/officials';
import {
  BARANGAY_SITIOS,
  CERTIFICATE_TYPE_META,
  FACILITY_ITEM_META,
  PAYMENT_STATUS_META,
} from '@/lib/constants/barangay';
import type {
  CedulaCtcLog,
  CertificateRequestWithResident,
  CtcType,
  FacilityBookingWithResident,
  PaymentStatus,
  Sitio,
} from '@/types/database';
import {
  cn,
  formatCurrency,
  formatFullDateTime,
  toCsvString,
} from '@/lib/utils';

type TreasuryTab = 'payments' | 'cedula' | 'exemptions';

interface TreasurerWorkspaceProps {
  initialCertificates: CertificateRequestWithResident[];
  initialBookings: FacilityBookingWithResident[];
  initialCedulaLogs: CedulaCtcLog[];
  isConfigured: boolean;
}

interface PaymentModalTarget {
  kind: 'certificate' | 'booking';
  id: string;
  label: string;
  payorName: string;
  sitio: string;
  suggestedFee: number;
  currentStatus: PaymentStatus;
  currentOr: string;
  currentAmount: number;
}

function isSameCalendarDay(iso: string | null | undefined, now: Date): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function isSameCalendarMonth(
  iso: string | null | undefined,
  now: Date
): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return (
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  );
}

export function TreasurerWorkspace({
  initialCertificates,
  initialBookings,
  initialCedulaLogs,
  isConfigured,
}: TreasurerWorkspaceProps) {
  const [certificates, setCertificates] =
    useState<CertificateRequestWithResident[]>(initialCertificates);
  const [bookings, setBookings] =
    useState<FacilityBookingWithResident[]>(initialBookings);
  const [cedulaLogs, setCedulaLogs] =
    useState<CedulaCtcLog[]>(initialCedulaLogs);

  const [activeTab, setActiveTab] = useState<TreasuryTab>('payments');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'unpaid' | 'paid'>(
    'unpaid'
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Record Payment & OR # Modal state
  const [modalTarget, setModalTarget] = useState<PaymentModalTarget | null>(
    null
  );
  const [modalStatus, setModalStatus] = useState<PaymentStatus>('paid');
  const [modalOrNumber, setModalOrNumber] = useState('');
  const [modalAmount, setModalAmount] = useState('');

  // Cedula / CTC inline form state
  const [ctcOrNumber, setCtcOrNumber] = useState('');
  const [ctcName, setCtcName] = useState('');
  const [ctcSitio, setCtcSitio] = useState<Sitio>('Balunbon');
  const [ctcType, setCtcType] = useState<CtcType>('individual');
  const [ctcAmount, setCtcAmount] = useState('35');
  const [ctcRemarks, setCtcRemarks] = useState('');

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isExporting, startExportTransition] = useTransition();

  // Compute daily & monthly collection KPIs
  const metrics = useMemo(() => {
    const now = new Date();
    const certToday = certificates
      .filter(
        (c) => c.payment_status === 'paid' && isSameCalendarDay(c.paid_at, now)
      )
      .reduce((sum, c) => sum + Number(c.amount_paid ?? 0), 0);
    const bookToday = bookings
      .filter(
        (b) => b.payment_status === 'paid' && isSameCalendarDay(b.paid_at, now)
      )
      .reduce((sum, b) => sum + Number(b.amount_paid ?? 0), 0);
    const ctcToday = cedulaLogs
      .filter((c) => isSameCalendarDay(c.issued_at, now))
      .reduce((sum, c) => sum + Number(c.amount_paid ?? 0), 0);

    const certMonth = certificates
      .filter(
        (c) =>
          c.payment_status === 'paid' && isSameCalendarMonth(c.paid_at, now)
      )
      .reduce((sum, c) => sum + Number(c.amount_paid ?? 0), 0);
    const bookMonth = bookings
      .filter(
        (b) =>
          b.payment_status === 'paid' && isSameCalendarMonth(b.paid_at, now)
      )
      .reduce((sum, b) => sum + Number(b.amount_paid ?? 0), 0);
    const ctcMonth = cedulaLogs
      .filter((c) => isSameCalendarMonth(c.issued_at, now))
      .reduce((sum, c) => sum + Number(c.amount_paid ?? 0), 0);

    const unpaidCerts = certificates.filter(
      (c) => c.payment_status === 'unpaid' && c.status !== 'rejected'
    ).length;
    const unpaidBookings = bookings.filter(
      (b) => b.payment_status === 'unpaid' && b.status !== 'rejected'
    ).length;
    const exemptCerts = certificates.filter(
      (c) => c.payment_status === 'exempt_free'
    ).length;

    return {
      dailyTotal: certToday + bookToday + ctcToday,
      monthlyTotal: certMonth + bookMonth + ctcMonth,
      unpaidCount: unpaidCerts + unpaidBookings,
      exemptCount: exemptCerts,
    };
  }, [certificates, bookings, cedulaLogs]);

  // Unified fee ledger (Certificates + Facility Bookings, excluding exempt_free from pending queue)
  const unifiedPaymentRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const certItems = certificates
      .filter((c) => c.payment_status !== 'exempt_free' && c.status !== 'rejected')
      .map((c) => ({
        kind: 'certificate' as const,
        id: c.id,
        reference: c.reference_code,
        categoryLabel: CERTIFICATE_TYPE_META[c.certificate_type].label,
        payorName: c.resident?.full_name ?? 'Resident',
        sitio: c.resident?.sitio ?? 'Balunbon',
        expectedFee: Number(c.fee_amount ?? 0),
        amountPaid: Number(c.amount_paid ?? 0),
        paymentStatus: c.payment_status,
        orNumber: c.or_number,
        paidAt: c.paid_at,
        createdAt: c.created_at,
      }));

    const bookingItems = bookings
      .filter((b) => b.payment_status !== 'exempt_free' && b.status !== 'rejected')
      .map((b) => ({
        kind: 'booking' as const,
        id: b.id,
        reference: `${FACILITY_ITEM_META[b.item_type].label} (×${b.quantity})`,
        categoryLabel: b.event_purpose,
        payorName: b.resident?.full_name ?? 'Resident',
        sitio: b.resident?.sitio ?? 'Balunbon',
        expectedFee:
          b.amount_paid > 0
            ? Number(b.amount_paid)
            : b.item_type === 'covered_court'
              ? 500
              : b.item_type === 'sound_system'
                ? 300
                : 150,
        amountPaid: Number(b.amount_paid ?? 0),
        paymentStatus: b.payment_status,
        orNumber: b.or_number,
        paidAt: b.paid_at,
        createdAt: b.created_at,
      }));

    return [...certItems, ...bookingItems]
      .filter((row) => {
        if (paymentFilter === 'unpaid' && row.paymentStatus !== 'unpaid')
          return false;
        if (paymentFilter === 'paid' && row.paymentStatus !== 'paid')
          return false;
        if (!q) return true;
        return (
          row.reference.toLowerCase().includes(q) ||
          row.payorName.toLowerCase().includes(q) ||
          row.categoryLabel.toLowerCase().includes(q) ||
          (row.orNumber ?? '').toLowerCase().includes(q) ||
          row.sitio.toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [certificates, bookings, paymentFilter, searchQuery]);

  const exemptRequests = useMemo(
    () =>
      certificates.filter(
        (c) =>
          c.payment_status === 'exempt_free' ||
          c.certificate_type === 'indigency' ||
          c.certificate_type === 'first_time_jobseeker'
      ),
    [certificates]
  );

  function openPaymentModal(row: (typeof unifiedPaymentRows)[number]) {
    setModalTarget({
      kind: row.kind,
      id: row.id,
      label: `${row.reference} — ${row.categoryLabel}`,
      payorName: row.payorName,
      sitio: row.sitio,
      suggestedFee: row.expectedFee,
      currentStatus: row.paymentStatus,
      currentOr: row.orNumber ?? '',
      currentAmount: row.amountPaid > 0 ? row.amountPaid : row.expectedFee,
    });
    setModalStatus(row.paymentStatus === 'unpaid' ? 'paid' : row.paymentStatus);
    setModalOrNumber(
      row.orNumber ||
      `OR-${new Date().getFullYear()}-${String(Math.floor(10000 + Math.random() * 89999))}`
    );
    setModalAmount(
      String(row.amountPaid > 0 ? row.amountPaid : row.expectedFee)
    );
    setFeedback(null);
  }

  function handleSavePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!modalTarget) return;

    const numericAmt = Number(modalAmount);
    if (Number.isNaN(numericAmt) || numericAmt < 0) {
      setFeedback({ type: 'error', message: 'Enter a valid peso amount.' });
      return;
    }

    if (modalStatus === 'paid' && modalOrNumber.trim().length < 3) {
      setFeedback({
        type: 'error',
        message: 'Official Receipt (OR #) is required when marking Paid.',
      });
      return;
    }

    const cleanOr =
      modalStatus === 'paid' ? modalOrNumber.trim().toUpperCase() : null;
    const nowIso = new Date().toISOString();

    if (!isConfigured) {
      if (modalTarget.kind === 'certificate') {
        setCertificates((prev) =>
          prev.map((c) =>
            c.id === modalTarget.id
              ? {
                ...c,
                payment_status: modalStatus,
                or_number: cleanOr,
                amount_paid: modalStatus === 'paid' ? numericAmt : 0,
                paid_at: modalStatus === 'unpaid' ? null : nowIso,
              }
              : c
          )
        );
      } else {
        setBookings((prev) =>
          prev.map((b) =>
            b.id === modalTarget.id
              ? {
                ...b,
                payment_status: modalStatus,
                or_number: cleanOr,
                amount_paid: modalStatus === 'paid' ? numericAmt : 0,
                paid_at: modalStatus === 'unpaid' ? null : nowIso,
              }
              : b
          )
        );
      }
      setFeedback({
        type: 'success',
        message: `Preview updated: Recorded ${PAYMENT_STATUS_META[modalStatus].label}${cleanOr ? ` (${cleanOr})` : ''} for ${modalTarget.payorName}.`,
      });
      setModalTarget(null);
      return;
    }

    startTransition(async () => {
      const result =
        modalTarget.kind === 'certificate'
          ? await recordCertificatePaymentAction({
            requestId: modalTarget.id,
            paymentStatus: modalStatus,
            orNumber: cleanOr ?? undefined,
            amountPaid: numericAmt,
          })
          : await recordBookingPaymentAction({
            bookingId: modalTarget.id,
            paymentStatus: modalStatus,
            orNumber: cleanOr ?? undefined,
            amountPaid: numericAmt,
          });

      if (result.error) {
        setFeedback({ type: 'error', message: result.error });
        return;
      }

      if (modalTarget.kind === 'certificate') {
        setCertificates((prev) =>
          prev.map((c) =>
            c.id === modalTarget.id
              ? {
                ...c,
                payment_status: result.paymentStatus ?? modalStatus,
                or_number: result.orNumber ?? null,
                amount_paid: result.amountPaid ?? 0,
                paid_at: result.paidAt ?? null,
              }
              : c
          )
        );
      } else {
        setBookings((prev) =>
          prev.map((b) =>
            b.id === modalTarget.id
              ? {
                ...b,
                payment_status: result.paymentStatus ?? modalStatus,
                or_number: result.orNumber ?? null,
                amount_paid: result.amountPaid ?? 0,
                paid_at: result.paidAt ?? null,
              }
              : b
          )
        );
      }

      setFeedback({
        type: 'success',
        message: `Official Receipt ${result.orNumber ? `${result.orNumber} ` : ''}recorded for ${modalTarget.payorName}.`,
      });
      setModalTarget(null);
    });
  }

  function handleLogCedula(e: React.FormEvent) {
    e.preventDefault();
    const numericAmt = Number(ctcAmount);

    if (ctcOrNumber.trim().length < 4 || ctcName.trim().length < 2) {
      setFeedback({
        type: 'error',
        message: 'Enter a valid CTC / OR number and taxpayer full name.',
      });
      return;
    }
    if (Number.isNaN(numericAmt) || numericAmt <= 0) {
      setFeedback({
        type: 'error',
        message: 'Cedula amount must be greater than ₱0.',
      });
      return;
    }

    if (!isConfigured) {
      const previewRow: CedulaCtcLog = {
        id: `demo-ctc-${Date.now()}`,
        or_number: ctcOrNumber.trim().toUpperCase(),
        resident_name: ctcName.trim(),
        sitio: ctcSitio,
        ctc_type: ctcType,
        amount_paid: numericAmt,
        remarks: ctcRemarks.trim() || null,
        collected_by: 'demo-treasurer',
        issued_at: new Date().toISOString(),
      };
      setCedulaLogs((prev) => [previewRow, ...prev]);
      setCtcOrNumber('');
      setCtcName('');
      setCtcRemarks('');
      setFeedback({
        type: 'success',
        message: `Preview logged: Cedula ${previewRow.or_number} (${formatCurrency(previewRow.amount_paid)}).`,
      });
      return;
    }

    startTransition(async () => {
      const res = await logCedulaCtcAction({
        orNumber: ctcOrNumber,
        residentName: ctcName,
        sitio: ctcSitio,
        ctcType,
        amountPaid: numericAmt,
        remarks: ctcRemarks,
      });

      if (res.error) {
        setFeedback({ type: 'error', message: res.error });
        return;
      }

      if (res.entry) {
        setCedulaLogs((prev) => [res.entry!, ...prev]);
      }
      setCtcOrNumber('');
      setCtcName('');
      setCtcRemarks('');
      setFeedback({
        type: 'success',
        message: `Cedula / CTC ${res.entry?.or_number ?? ''} logged to the Barangay Treasury ledger.`,
      });
    });
  }

  function triggerDownload(csvContent: string, fileName: string) {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleExportCsv() {
    if (!isConfigured) {
      const headers = [
        'Date',
        'Category',
        'Reference',
        'OR / CTC #',
        'Payor',
        'Sitio',
        'Status',
        'Amount (PHP)',
      ];
      const rows: Array<Array<string | number | null>> = [];
      for (const c of certificates.filter(
        (item) =>
          item.payment_status === 'paid' ||
          item.payment_status === 'exempt_free'
      )) {
        rows.push([
          c.paid_at ?? c.created_at,
          `Certificate (${c.certificate_type})`,
          c.reference_code,
          c.or_number ?? 'EXEMPT',
          c.resident?.full_name ?? 'Resident',
          c.resident?.sitio ?? '',
          c.payment_status,
          Number(c.amount_paid ?? 0).toFixed(2),
        ]);
      }
      for (const b of bookings.filter(
        (item) =>
          item.payment_status === 'paid' ||
          item.payment_status === 'exempt_free'
      )) {
        rows.push([
          b.paid_at ?? b.created_at,
          `Facility Rental (${b.item_type})`,
          `Qty ${b.quantity}`,
          b.or_number ?? 'EXEMPT',
          b.resident?.full_name ?? 'Resident',
          b.resident?.sitio ?? '',
          b.payment_status,
          Number(b.amount_paid ?? 0).toFixed(2),
        ]);
      }
      for (const ctc of cedulaLogs) {
        rows.push([
          ctc.issued_at,
          `Cedula / CTC (${ctc.ctc_type})`,
          ctc.remarks ?? 'Community Tax Certificate',
          ctc.or_number,
          ctc.resident_name,
          ctc.sitio,
          'paid',
          Number(ctc.amount_paid ?? 0).toFixed(2),
        ]);
      }
      triggerDownload(
        toCsvString(headers, rows),
        `barangay-treasury-preview-${new Date().toISOString().slice(0, 10)}.csv`
      );
      return;
    }

    startExportTransition(async () => {
      const res = await exportTreasuryCollectionsCsvAction();
      if (res.error || !res.csv) {
        setFeedback({
          type: 'error',
          message: res.error || 'Unable to export treasury CSV.',
        });
        return;
      }
      triggerDownload(
        res.csv,
        res.fileName ?? 'barangay-treasury-collections.csv'
      );
    });
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className={cn(
            'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm',
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          )}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 4 Collection Summary Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            Collected Today
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700 tabular-nums">
            {formatCurrency(metrics.dailyTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Certs, Paid Rentals &amp; Cedula
          </p>
        </div>

        <div className="rounded-xl border border-[#BFDBFE] bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            Month-to-Date Collections
          </p>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatCurrency(metrics.monthlyTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Verified OR &amp; CTC ledger total
          </p>
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            Pending Fee Payments
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-700 tabular-nums">
            {metrics.unpaidCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Awaiting Official Receipt (OR #)
          </p>
        </div>

        <div className="rounded-xl border border-sky-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">
            Free Exemptions Logged
          </p>
          <p className="mt-1.5 text-2xl font-bold text-sky-700 tabular-nums">
            {metrics.exemptCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Indigency &amp; RA 11261 (₱0.00)
          </p>
        </div>
      </div>

      {/* Tabs + CSV Export Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['payments', 'Pending & Paid Fees', Receipt],
              ['cedula', 'Cedula / CTC Batch Logs', FileSpreadsheet],
              ['exemptions', 'Free Exemption Log (₱0)', BadgeCheck],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors',
                activeTab === key
                  ? 'bg-[#3B82F6] text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={isExporting}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-65"
        >
          {isExporting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Export Collections CSV
        </button>
      </div>

      {/* TAB 1: PENDING & PAID FEES (Certificates + Rentals) */}
      {activeTab === 'payments' && (
        <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['unpaid', 'Pending Payment'],
                  ['paid', 'Paid (OR Issued)'],
                  ['all', 'All Fee Items'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={paymentFilter === key}
                  onClick={() => setPaymentFilter(key)}
                  className={cn(
                    'min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                    paymentFilter === key
                      ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <search className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              />
              <input
                type="search"
                aria-label="Search treasury fee items by payor, reference, or OR number"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search payor, ref, OR #..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
              />
            </search>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Certificate and facility fee collections"
            className="overflow-x-auto overscroll-x-contain"
          >
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">
                Certificate and Facility Rental Fee Collections Ledger
              </caption>
              <thead className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Type &amp; Reference</th>
                  <th scope="col" className="px-4 py-3.5">Payor &amp; Sitio</th>
                  <th scope="col" className="px-4 py-3.5">Amount</th>
                  <th scope="col" className="px-4 py-3.5">Payment / OR #</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {unifiedPaymentRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-10 text-center text-sm text-slate-500"
                    >
                      No fee items match this filter.
                    </td>
                  </tr>
                ) : (
                  unifiedPaymentRows.map((row) => (
                    <tr
                      key={`${row.kind}-${row.id}`}
                      className="transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-start gap-2.5">
                          <span
                            className={cn(
                              'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                              row.kind === 'certificate'
                                ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                                : 'bg-indigo-50 text-indigo-600'
                            )}
                          >
                            {row.kind === 'certificate' ? (
                              <FileBadge2 className="h-3.5 w-3.5" />
                            ) : (
                              <CalendarRange className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div>
                            <p className="font-semibold text-[#0F172A]">
                              {row.reference}
                            </p>
                            <p className="text-xs text-slate-500">
                              {row.categoryLabel}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#0F172A]">
                          {row.payorName}
                        </p>
                        <p className="text-xs text-slate-500">{row.sitio}</p>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#0F172A]">
                        {formatCurrency(
                          row.paymentStatus === 'paid'
                            ? row.amountPaid
                            : row.expectedFee
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                            PAYMENT_STATUS_META[row.paymentStatus].badgeClass
                          )}
                        >
                          {PAYMENT_STATUS_META[row.paymentStatus].label}
                        </span>
                        {row.orNumber && (
                          <p className="mt-1 font-mono text-xs font-semibold text-emerald-700">
                            {row.orNumber}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openPaymentModal(row)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                            row.paymentStatus === 'unpaid'
                              ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          )}
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          {row.paymentStatus === 'unpaid'
                            ? 'Record Payment & Issue OR #'
                            : 'Edit OR #'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: CEDULA / CTC BATCH LOGS */}
      {activeTab === 'cedula' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Plus className="h-4 w-4 text-[#3B82F6]" />
              Log New Cedula / CTC Issuance
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Record Community Tax Certificate (Individual or Business) batch
              collections directly into the Treasury ledger.
            </p>

            <form onSubmit={handleLogCedula} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="ctc-or"
                  className="mb-1 block text-xs font-semibold text-[#0F172A]"
                >
                  CTC / OR Serial Number
                </label>
                <input
                  id="ctc-or"
                  type="text"
                  required
                  value={ctcOrNumber}
                  onChange={(e) => setCtcOrNumber(e.target.value)}
                  placeholder="CTC-2026-1095"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
                />
              </div>

              <div>
                <label
                  htmlFor="ctc-name"
                  className="mb-1 block text-xs font-semibold text-[#0F172A]"
                >
                  Taxpayer / Business Name
                </label>
                <input
                  id="ctc-name"
                  type="text"
                  required
                  value={ctcName}
                  onChange={(e) => setCtcName(e.target.value)}
                  placeholder="Juan M. Dela Cruz"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="ctc-sitio"
                    className="mb-1 block text-xs font-semibold text-[#0F172A]"
                  >
                    Sitio
                  </label>
                  <select
                    id="ctc-sitio"
                    value={ctcSitio}
                    onChange={(e) => setCtcSitio(e.target.value as Sitio)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
                  >
                    {BARANGAY_SITIOS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ctc-type"
                    className="mb-1 block text-xs font-semibold text-[#0F172A]"
                  >
                    CTC Type
                  </label>
                  <select
                    id="ctc-type"
                    value={ctcType}
                    onChange={(e) => setCtcType(e.target.value as CtcType)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
                  >
                    <option value="individual">Individual</option>
                    <option value="business">Business</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="ctc-amount"
                  className="mb-1 block text-xs font-semibold text-[#0F172A]"
                >
                  Total Amount Collected (₱)
                </label>
                <input
                  id="ctc-amount"
                  type="number"
                  min="1"
                  step="0.50"
                  required
                  value={ctcAmount}
                  onChange={(e) => setCtcAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
                />
              </div>

              <div>
                <label
                  htmlFor="ctc-remarks"
                  className="mb-1 block text-xs font-semibold text-[#0F172A]"
                >
                  Remarks (Optional)
                </label>
                <input
                  id="ctc-remarks"
                  type="text"
                  value={ctcRemarks}
                  onChange={(e) => setCtcRemarks(e.target.value)}
                  placeholder="Basic tax + employment / business renewal"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#DBEAFE]"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:opacity-65"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Coins className="h-4 w-4" />
                )}
                Record Cedula Collection
              </button>
            </form>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs lg:col-span-2">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Cedula / CTC Issuance Ledger
                </h2>
                <p className="text-xs text-slate-500">
                  {cedulaLogs.length} record{cedulaLogs.length === 1 ? '' : 's'}{' '}
                  &bull; Subtotal:{' '}
                  <strong className="text-emerald-700">
                    {formatCurrency(
                      cedulaLogs.reduce(
                        (s, item) => s + Number(item.amount_paid ?? 0),
                        0
                      )
                    )}
                  </strong>
                </p>
              </div>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Cedula and CTC issuance ledger"
              className="overflow-x-auto"
            >
              <table className="w-full min-w-[560px] text-left text-xs">
                <caption className="sr-only">
                  Cedula and Community Tax Certificate Issuance Ledger
                </caption>
                <thead className="border-b border-slate-100 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">CTC / OR #</th>
                    <th scope="col" className="px-4 py-3">Taxpayer &amp; Sitio</th>
                    <th scope="col" className="px-4 py-3">Type</th>
                    <th scope="col" className="px-4 py-3">Issued At</th>
                    <th scope="col" className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cedulaLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-8 text-center text-slate-500"
                      >
                        No Cedula / CTC entries recorded yet.
                      </td>
                    </tr>
                  ) : (
                    cedulaLogs.map((ctc) => (
                      <tr key={ctc.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-5 py-3 font-mono font-bold text-[#1D4ED8]">
                          {ctc.or_number}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#0F172A]">
                            {ctc.resident_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {ctc.sitio}
                            {ctc.remarks ? ` · ${ctc.remarks}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3 capitalize text-slate-600">
                          {ctc.ctc_type}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {formatFullDateTime(ctc.issued_at)}
                        </td>
                        <td className="px-5 py-3 text-right font-bold text-emerald-700">
                          {formatCurrency(Number(ctc.amount_paid ?? 0))}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: FREE EXEMPTION LOG (INDIGENCY & RA 11261) */}
      {activeTab === 'exemptions' && (
        <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-[#0F172A]">
              First-Time Jobseeker (RA 11261) &amp; Indigency Fee-Exemption Log
            </h2>
            <p className="text-xs text-slate-500">
              Audit trail of statutory ₱0.00 fee-exempt issuances for Barangay
              Treasury reporting.
            </p>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Fee-exempt certificate log"
            className="overflow-x-auto"
          >
            <table className="w-full min-w-[640px] text-left text-xs">
              <caption className="sr-only">
                First-Time Jobseeker and Indigency Fee Exemption Audit Log
              </caption>
              <thead className="border-b border-slate-100 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3">Reference Code</th>
                  <th scope="col" className="px-4 py-3">Resident &amp; Sitio</th>
                  <th scope="col" className="px-4 py-3">Exemption Basis</th>
                  <th scope="col" className="px-4 py-3">Date Filed</th>
                  <th scope="col" className="px-5 py-3 text-right">Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exemptRequests.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-8 text-center text-slate-500"
                    >
                      No fee-exempt certificate requests logged yet.
                    </td>
                  </tr>
                ) : (
                  exemptRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-mono font-bold text-[#0F172A]">
                        {req.reference_code}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#0F172A]">
                          {req.resident?.full_name ?? 'Resident'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {req.resident?.sitio ?? ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#0F172A]">
                          {CERTIFICATE_TYPE_META[req.certificate_type].label}
                        </p>
                        <p className="line-clamp-1 text-xs text-slate-500">
                          {req.purpose}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatFullDateTime(req.created_at)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-800">
                          Exempt • ₱0.00
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Record Payment & Issue OR # Modal */}
      <ModalDialog
        open={Boolean(modalTarget)}
        onClose={() => setModalTarget(null)}
        ariaLabelledBy="or-modal-title"
        panelClassName="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        {modalTarget && (
          <>
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Barangay Treasury Collection
                </span>
                <h1
                  id="or-modal-title"
                  className="mt-1.5 text-base font-bold text-[#0F172A]"
                >
                  Record Payment &amp; Issue OR #
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  {modalTarget.payorName} ({modalTarget.sitio}) &bull;{' '}
                  {modalTarget.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="or-status"
                  className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                >
                  Payment Status
                </label>
                <select
                  id="or-status"
                  value={modalStatus}
                  onChange={(e) =>
                    setModalStatus(e.target.value as PaymentStatus)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                >
                  <option value="paid">Paid (Official Receipt Issued)</option>
                  <option value="exempt_free">Fee Exempt (₱0.00)</option>
                  <option value="unpaid">Unpaid / Pending</option>
                </select>
              </div>

              {modalStatus === 'paid' && (
                <>
                  <div>
                    <label
                      htmlFor="or-number"
                      className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                    >
                      Official Receipt (OR #)
                    </label>
                    <input
                      id="or-number"
                      type="text"
                      required
                      value={modalOrNumber}
                      onChange={(e) => setModalOrNumber(e.target.value)}
                      placeholder="OR-2026-10425"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm font-semibold text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="or-amount"
                      className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                    >
                      Amount Collected (₱)
                    </label>
                    <input
                      id="or-amount"
                      type="number"
                      min="0"
                      step="0.50"
                      required
                      value={modalAmount}
                      onChange={(e) => setModalAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#3B82F6] focus:outline-none focus:ring-3 focus:ring-[#DBEAFE]"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalTarget(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-65"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Recording...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Payment
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </ModalDialog>
    </div>
  );
}
