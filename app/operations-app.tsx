"use client";

import {
  Banknote, CalendarDays, Check, CircleDollarSign,
  FileText, Printer, ReceiptText, Search, Trash2, Truck,
  UsersRound, WalletCards, Wrench, X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { VIEW_TO_SLUG } from "./view-routes";
import {
  addDays, Bill, BillCharge, BillVehicleLine, BusinessExpenseCategory, CampaignBooking,
  calculateBillTotal, calculateEmployeeLedger, calculatePayrollRange,
  Client, ClientCategory, ClientReceipt, EmployeeRate, FleetStore, getEmployeeAdvancesWithRecoveries, inclusiveDays, isEmployeeActiveOnDate, PaymentMode,
  nextBillNumber, PayrollPayment, rateOnDate, weekFor,
} from "./fleet-domain";
import { Actions, AttendanceCalendar, Button, Row, Status, Table } from "./operations-components";
import {
  BillPaymentModal, BillReceipt, BillingComposer, CampaignBillModeModal, CampaignQuotation,
  ConsolidateBillsModal, ConsolidatedInvoice, Invoice, QuotationComposer, RecordLossModal,
} from "./operations-billing";
import { ClientReceiptFormModal, ClientReceiptViewModal } from "./operations-receipts";
import { CampaignAttendanceView, CampaignBookingForm } from "./operations-campaigns";
import { CampaignsView, ClientLedgersView, ClientsView } from "./operations-client-views";
import { QuotationsView } from "./operations-quotations";
import { EntryForm, MaintenanceEntryForm } from "./operations-forms";
import { BillingView, ExpensesView, OverviewView } from "./operations-finance-views";
import { OtherBillLedgersView, OtherBillsView } from "./operations-other-bills";
import { EmployeeAdvanceHistoryModal, EmployeeRecordModal } from "./operations-records";
import {
  Metric, PageHead, ReportCategoryDetailModal,
  ReportDetailModal,
} from "./operations-reports";
import { ReportsView } from "./operations-reports-view";
import { AttendanceView, EmployeesView, PayrollView } from "./operations-workforce-views";
import {
  billBalance, billPaid, bookingEnd, bookingStatus, bookingVehicleLines, campaignBillingStartDate, campaignSlotKey,
  campaignMonthOptions, campaignSlotPresentDays, expenseClientBilling,
  expenseProfit, findCampaignBillForRange, fmt, isoToday, matchesReportCategory, money, nextId, otherBillBalance, otherBillCost,
  ReportProfitCategory, reportProfitCategories, supplierBalance, supplierPaid,
} from "./operations-utils";
import { EditableSelfExpensesView } from "./operations-expenses";
import { MaintenanceManager } from "./maintenance-manager";
import type { Dialog } from "./operations-forms";
import type { ReportDetailKind } from "./operations-reports";
export { SelfExpensesView } from "./operations-expenses";
import { useFleetStore } from "./use-fleet-store";
import {
  MaintenancePaymentReceiptModal,
  SupplierCardsView,
  SupplierPaymentModal,
} from "./operations-suppliers";
import { OperationsShell, type View } from "./operations-shell";
export { SupplierLedgerPrint, SupplierProfilesView, SupplierStatementPrint } from "./operations-suppliers";


type ImportedContact = { id: number; firmName: string; mobile: string; alternatePhone?: string };

export default function OperationsApp({ initialView = "overview" }: { initialView?: View }) {
  const router = useRouter();
  const { store, setStore, storageReady } = useFleetStore();
  const [view, setView] = useState<View>(initialView), [menu, setMenu] = useState(false), [dialog, setDialog] = useState<Dialog>(null), [toast, setToast] = useState(""), [search, setSearch] = useState(""), [clientSearch, setClientSearch] = useState(""), [campaignSearch, setCampaignSearch] = useState(""), [campaignMonth, setCampaignMonth] = useState(""), [ledgerSearch, setLedgerSearch] = useState(""), [billingSearch, setBillingSearch] = useState(""), [clientCampaignFilter, setClientCampaignFilter] = useState<"Search" | "Ongoing" | "Completed">("Search"), [clientCategoryFilter, setClientCategoryFilter] = useState<ClientCategory | "All">("All");
  const [openNavSections, setOpenNavSections] = useState<Set<string>>(() => new Set());
  const [editingEmployeeId, setEditingEmployeeId] = useState<number | null>(null);
  const [editingAdvanceId, setEditingAdvanceId] = useState<number | null>(null);
  const [employeeRecordId, setEmployeeRecordId] = useState<number | null>(null);
  const [maintenanceEntryCategory, setMaintenanceEntryCategory] = useState<BusinessExpenseCategory>();
  const [maintenancePaymentExpense, setMaintenancePaymentExpense] = useState<FleetStore["businessExpenses"][number] | null>(null);
  const [receiptModal, setReceiptModal] = useState<{ paidTo: string; description?: string; category?: string; payment: { id?: number; date: string; amount: number; mode?: PaymentMode; reference?: string; note?: string } } | null>(null);
  const [editingClientId, setEditingClientId] = useState<number | null>(null);
  const [ledgerClientId, setLedgerClientId] = useState<number | null>(null);
  const [editingVehicleId, setEditingVehicleId] = useState<number | null>(null);
  const [editingCampaign, setEditingCampaign] = useState<CampaignBooking | null>(null);
  const [campaignFormMode, setCampaignFormMode] = useState<"edit" | "renew" | "extend">("edit");
  const [campaignFormOpen, setCampaignFormOpen] = useState(false);
  const [campaignBillBooking, setCampaignBillBooking] = useState<CampaignBooking | null>(null);
  const [draftCampaignBooking, setDraftCampaignBooking] = useState<CampaignBooking | null>(null);
  const [composeQuotation, setComposeQuotation] = useState(false);
  const [quotationDraft, setQuotationDraft] = useState<Bill | null>(null);
  const [quotationBooking, setQuotationBooking] = useState<CampaignBooking | null>(null);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [paymentBill, setPaymentBill] = useState<Bill | null>(null);
  const [lossBill, setLossBill] = useState<Bill | null>(null);
  const [consolidateOpen, setConsolidateOpen] = useState(false);
  const [consolidatedBills, setConsolidatedBills] = useState<Bill[]>([]);
  const [attendanceDate, setAttendanceDate] = useState(isoToday()), [attendanceReportFrom, setAttendanceReportFrom] = useState(`${isoToday().slice(0, 7)}-01`), [attendanceReportTo, setAttendanceReportTo] = useState(isoToday()), [payrollWeek, setPayrollWeek] = useState(weekFor(isoToday()).start), [payrollPeriodEnd, setPayrollPeriodEnd] = useState(weekFor(isoToday()).end), [composeBill, setComposeBill] = useState(false), [billingClientId, setBillingClientId] = useState(0), [invoice, setInvoice] = useState<Bill | null>(null), [receipt, setReceipt] = useState<Bill | null>(null), [reportPeriod, setReportPeriod] = useState<"Month" | "Quarter" | "Year" | "Date range">("Month");
  const [receiptFormOpen, setReceiptFormOpen] = useState(false);
  const [receiptFormClientId, setReceiptFormClientId] = useState<number | null | undefined>(undefined);
  const [editingReceipt, setEditingReceipt] = useState<ClientReceipt | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<ClientReceipt | null>(null);
  const [reportFrom, setReportFrom] = useState(`${isoToday().slice(0, 7)}-01`), [reportTo, setReportTo] = useState(isoToday());
  const [reportMonth, setReportMonth] = useState(() => isoToday().slice(0, 7));
  const [reportQuarter, setReportQuarter] = useState(() => Math.floor((Number(isoToday().slice(5, 7)) - 1) / 3) + 1);
  const [reportQuarterYear, setReportQuarterYear] = useState(() => Number(isoToday().slice(0, 4)));
  const [reportYear, setReportYear] = useState(() => Number(isoToday().slice(0, 4)));
  const [reportProfitCategory, setSelectedReportProfitCategory] = useState<ReportProfitCategory>("All");
  const [reportCategoryDetail, setReportCategoryDetail] = useState<ReportProfitCategory | null>(null);
  const [reportDetail, setReportDetail] = useState<ReportDetailKind | null>(null);
  const [attendanceDraft, setAttendanceDraft] = useState<Record<number, boolean>>(() => ({ ...(store.attendance[isoToday()] ?? {}) }));
  const [attendanceDirty, setAttendanceDirty] = useState(false);
  const [vehicleAttendanceDate, setVehicleAttendanceDate] = useState(isoToday());
  const [vehicleAttendanceDraft, setVehicleAttendanceDraft] = useState<Record<number, boolean>>(() => ({ ...(store.vehicleAttendance[isoToday()] ?? {}) }));
  const [vehicleAttendanceDirty, setVehicleAttendanceDirty] = useState(false);
  const [advanceSearch, setAdvanceSearch] = useState("");
  const [advanceHistoryEmployeeId, setAdvanceHistoryEmployeeId] = useState<number | null>(null);

  // Sync view state when the URL-driven initialView prop changes
  // (handles direct URL access, browser back/forward, and page refresh)
  useEffect(() => { setView(initialView); }, [initialView]);

  useEffect(() => {
    if (!storageReady) return;
    let cancelled = false;
    fetch("/imported-contacts.json").then((response) => response.json() as Promise<ImportedContact[]>).then((contacts) => {
      if (cancelled) return;
      setStore((current) => {
        const existingIds = new Set(current.clients.map((client) => client.id));
        const existingPhones = new Set(current.clients.flatMap((client) => [client.mobile, client.alternatePhone].filter(Boolean)));
        const existingNames = new Set(current.clients.map((client) => client.firmName.trim().toLowerCase()));
        const imported = contacts.filter((contact) => !existingIds.has(contact.id) && !(contact.mobile ? existingPhones.has(contact.mobile) : existingNames.has(contact.firmName.trim().toLowerCase()))).map((contact) => ({ ...contact, ownerName: "", address: "", dateOfBirth: "" as const, email: "", categories: [] as ClientCategory[], status: "Active" as const }));
        let updatedClients = imported.length ? [...current.clients, ...imported] : current.clients;
        
        let babaSon = updatedClients.find((c) => c.firmName.toLowerCase().includes("baba") && c.firmName.toLowerCase().includes("son"));
        if (!babaSon) {
          babaSon = {
            id: nextId(updatedClients),
            firmName: "Baba Son",
            ownerName: "Baba Son",
            address: "Wardha",
            mobile: "+919850545111",
            dateOfBirth: "",
            email: "",
            categories: ["Other"],
            status: "Active",
          };
          updatedClients = [babaSon, ...updatedClients];
        }

        let updatedBills = current.bills;
        const hasBabaBill = updatedBills.some((b) => b.clientId === babaSon!.id || b.client.firmName.toLowerCase().includes("baba"));
        if (!hasBabaBill) {
          const nextNum = nextBillNumber(updatedBills, current.nextBillNumber || 1);
          const babaBill: Bill = {
            id: nextId(updatedBills),
            number: nextNum,
            billDate: "2026-08-01",
            clientId: babaSon.id,
            client: {
              firmName: babaSon.firmName,
              ownerName: babaSon.ownerName || "Baba Son",
              address: babaSon.address || "Wardha",
              mobile: babaSon.mobile || "+919850545111",
              email: babaSon.email || "",
            },
            vehicleLines: [
              {
                id: 1,
                vehicleId: 0,
                startDate: "2026-08-01",
                endDate: "2026-08-30",
                bookedDays: 30,
                advertisementDays: 30,
                offDays: 0,
                dailyRate: 800,
                driverNames: [],
              },
            ],
            charges: [
              {
                id: 1,
                category: "Banner / printing",
                description: "Rickshaw banner printing",
                quantity: 1,
                rate: 3000,
                amount: 3000,
              },
              {
                id: 2,
                category: "Pasting",
                description: "Banner pasting",
                quantity: 1,
                rate: 1000,
                amount: 1000,
              },
            ],
            advanceReceived: 5000,
            paymentMode: "Cash",
            payments: [],
            total: 28000,
            status: "Pending",
          };
          updatedBills = [babaBill, ...updatedBills];
        }

        let updatedBookings = current.campaignBookings;
        const hasBabaBooking = updatedBookings.some((b) => b.clientId === babaSon!.id || b.client.firmName.toLowerCase().includes("baba"));
        if (!hasBabaBooking) {
          const babaBooking: CampaignBooking = {
            id: nextId(updatedBookings),
            month: "2026-08",
            clientId: babaSon.id,
            client: {
              firmName: babaSon.firmName,
              ownerName: babaSon.ownerName || "Baba Son",
              address: babaSon.address || "Wardha",
              mobile: babaSon.mobile || "+919850545111",
              email: babaSon.email || "",
            },
            startDate: "2026-08-01",
            endDate: "2026-08-30",
            vehiclePeriods: [
              {
                id: 1,
                type: "Rickshaw",
                vehicleIds: [],
                startDate: "2026-08-01",
                endDate: "2026-08-30",
                quantity: 1,
                dailyRate: 800,
              },
            ],
            facilities: [
              {
                id: 1,
                category: "Banner / printing",
                description: "Rickshaw banner printing",
                quantity: 1,
                rate: 3000,
              },
              {
                id: 2,
                category: "Pasting",
                description: "Banner pasting",
                quantity: 1,
                rate: 1000,
              },
            ],
          };
          updatedBookings = [babaBooking, ...updatedBookings];
        }

        return { ...current, clients: updatedClients, bills: updatedBills, campaignBookings: updatedBookings };
      });
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [setStore, storageReady]);
  useEffect(() => { const receivePayment = (event: Event) => setPaymentBill(store.bills.find((bill) => bill.id === (event as CustomEvent<number>).detail) ?? null); window.addEventListener("fleetflow:receive-payment", receivePayment); return () => window.removeEventListener("fleetflow:receive-payment", receivePayment); }, [store.bills]);
  useEffect(() => { const recordLoss = (event: Event) => setLossBill(store.bills.find((bill) => bill.id === (event as CustomEvent<number>).detail) ?? null); window.addEventListener("fleetflow:record-loss", recordLoss); return () => window.removeEventListener("fleetflow:record-loss", recordLoss); }, [store.bills]);
  useEffect(() => { const openReportDetail = (event: Event) => setReportDetail((event as CustomEvent<ReportDetailKind>).detail); window.addEventListener("fleetflow:report-detail", openReportDetail); return () => window.removeEventListener("fleetflow:report-detail", openReportDetail); }, []);
  useEffect(() => { const openQuotation = (event: Event) => setQuotationBooking(store.campaignBookings.find((booking) => booking.id === (event as CustomEvent<number>).detail) ?? null); window.addEventListener("fleetflow:campaign-quotation", openQuotation); return () => window.removeEventListener("fleetflow:campaign-quotation", openQuotation); }, [store.campaignBookings]);
  useEffect(() => { const openQuotationComposer = () => setComposeQuotation(true); window.addEventListener("fleetflow:quotation-picker", openQuotationComposer); return () => window.removeEventListener("fleetflow:quotation-picker", openQuotationComposer); }, []);
  useEffect(() => { const selectCampaignMonth = (event: Event) => setCampaignMonth((event as CustomEvent<string>).detail); window.addEventListener("fleetflow:campaign-month", selectCampaignMonth); return () => window.removeEventListener("fleetflow:campaign-month", selectCampaignMonth); }, []);
  useEffect(() => { const sendCurrentCampaignMonth = () => window.dispatchEvent(new CustomEvent<string>("fleetflow:campaign-month-current", { detail: campaignMonth })); window.addEventListener("fleetflow:campaign-month-current-request", sendCurrentCampaignMonth); return () => window.removeEventListener("fleetflow:campaign-month-current-request", sendCurrentCampaignMonth); }, [campaignMonth]);
  useEffect(() => {
    const sendCampaignMonths = () => window.dispatchEvent(new CustomEvent<string[]>("fleetflow:campaign-month-options", { detail: campaignMonthOptions(store.campaignBookings) }));
    window.addEventListener("fleetflow:campaign-month-options-request", sendCampaignMonths);
    queueMicrotask(sendCampaignMonths);
    return () => window.removeEventListener("fleetflow:campaign-month-options-request", sendCampaignMonths);
  }, [store.campaignBookings]);
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2200); };
  const commit = (updated: FleetStore, message: string) => { setStore(updated); setDialog(null); notify(message); };
  const setReportProfitCategory = (category: ReportProfitCategory) => { setSelectedReportProfitCategory(category); setReportCategoryDetail(category); };
  const selectAttendanceDate = (date: string) => { if (attendanceDirty && !window.confirm("Discard unsaved attendance changes?")) return; setAttendanceDate(date); setAttendanceDraft({ ...(store.attendance[date] ?? {}) }); setAttendanceDirty(false); };
  const markAllEmployeesPresent = () => { setAttendanceDraft((current) => ({ ...current, ...Object.fromEntries(attendanceEmployees.map((employee) => [employee.id, true])) })); setAttendanceDirty(true); };
  const markAllEmployeesAbsent = () => { setAttendanceDraft((current) => ({ ...current, ...Object.fromEntries(attendanceEmployees.map((employee) => [employee.id, false])) })); setAttendanceDirty(true); };
  const setEmployeeAttendance = (employeeId: number, present: boolean) => { setAttendanceDraft((current) => ({ ...current, [employeeId]: present })); setAttendanceDirty(true); };
  const saveAttendance = () => { setStore((current) => ({ ...current, attendance: { ...current.attendance, [attendanceDate]: attendanceDraft } })); setAttendanceDirty(false); notify(`Attendance saved for ${fmt(attendanceDate)}`); };
  const selectVehicleAttendanceDate = (date: string) => { if (vehicleAttendanceDirty && !window.confirm("Discard unsaved vehicle attendance changes?")) return; setVehicleAttendanceDate(date); setVehicleAttendanceDraft({ ...(store.vehicleAttendance[date] ?? {}) }); setVehicleAttendanceDirty(false); };
  const saveVehicleAttendance = () => { setStore((current) => ({ ...current, vehicleAttendance: { ...current.vehicleAttendance, [vehicleAttendanceDate]: vehicleAttendanceDraft } })); setVehicleAttendanceDirty(false); notify(`Vehicle attendance saved for ${fmt(vehicleAttendanceDate)}`); };
  const remove = (collection: "employees" | "vehicles" | "clients" | "businessExpenses", id: number) => { if (!window.confirm("Delete this record?")) return; setStore((current) => ({ ...current, [collection]: current[collection].filter((item) => item.id !== id) })); };
  const removeBill = (id: number) => {
    const deletingBill = store.bills.find((b) => b.id === id);
    if (!window.confirm("Are you sure you want to delete this bill? This will also un-link it from any campaign.")) return;
    setStore((current) => ({
      ...current,
      bills: current.bills
        .filter((b) => b.id !== id)
        .map((b) => (b.carriedToBillNumber === deletingBill?.number ? { ...b, carriedToBillNumber: undefined } : b)),
      campaignBookings: current.campaignBookings.map((c) =>
        c.generatedBillId === id ? { ...c, generatedBillId: undefined } : c
      ),
      receipts: (current.receipts ?? []).map((r) =>
        r.billId === id
          ? { ...r, status: "Unbilled" as const, billId: undefined, billNumber: undefined }
          : r
      ),
    }));
    if (invoice?.id === id) setInvoice(null);
    notify("Bill deleted successfully");
  };
  const openCreateReceipt = (clientId?: number) => {
    setEditingReceipt(null);
    setReceiptFormClientId(clientId);
    setReceiptFormOpen(true);
  };
  const openEditReceipt = (receiptToEdit: ClientReceipt) => {
    setEditingReceipt(receiptToEdit);
    setReceiptFormClientId(receiptToEdit.clientId);
    setReceiptFormOpen(true);
  };
  const removeReceipt = (receiptId: number) => {
    const target = (store.receipts ?? []).find((r) => r.id === receiptId);
    if (!target) return;
    if (
      !window.confirm(
        `Are you sure you want to delete receipt REC-${String(target.number).padStart(4, "0")} of ${money(
          target.amount,
        )}?`,
      )
    )
      return;
    setStore((current) => ({
      ...current,
      receipts: (current.receipts ?? []).filter((r) => r.id !== receiptId),
    }));
    notify("Receipt deleted");
  };
  const saveReceipt = (savedReceipt: ClientReceipt) => {
    setStore((current) => {
      const existing = current.receipts ?? [];
      const isNew = !existing.some((r) => r.id === savedReceipt.id);
      const oldReceipt = existing.find((r) => r.id === savedReceipt.id);
      const updatedReceipts = isNew
        ? [...existing, savedReceipt]
        : existing.map((r) => (r.id === savedReceipt.id ? savedReceipt : r));

      let updatedBills = current.bills;
      const targetBillId = savedReceipt.billId ?? oldReceipt?.billId;
      if (targetBillId) {
        const diff = (!isNew && oldReceipt && oldReceipt.amount !== savedReceipt.amount)
          ? savedReceipt.amount - oldReceipt.amount
          : 0;
        updatedBills = current.bills.map((b) => {
          if (b.id !== targetBillId) return b;
          const newAdvance = Math.max(0, (b.advanceReceived ?? 0) + diff);
          const totalPaid = newAdvance + (b.payments ?? []).reduce((sum, p) => sum + p.amount, 0);
          const activeLoss = savedReceipt.lossAmount !== undefined ? (savedReceipt.lossAmount || 0) : (b.lossAmount ?? 0);
          const activeTds = savedReceipt.tdsAmount !== undefined ? (savedReceipt.tdsAmount || 0) : (b.tdsAmount ?? 0);
          const netBillTotal = b.total + (b.previousBalance ?? 0);
          return {
            ...b,
            advanceReceived: newAdvance,
            lossAmount: activeLoss > 0 ? activeLoss : undefined,
            lossReason: activeLoss > 0 ? (savedReceipt.lossReason || b.lossReason) : undefined,
            lossDate: activeLoss > 0 ? (savedReceipt.lossDate || b.lossDate) : undefined,
            tdsAmount: activeTds > 0 ? activeTds : undefined,
            tdsNote: activeTds > 0 ? (savedReceipt.tdsNote || b.tdsNote) : undefined,
            tdsDate: activeTds > 0 ? (savedReceipt.tdsDate || b.tdsDate) : undefined,
            status: (totalPaid + activeLoss + activeTds) >= netBillTotal ? "Paid" : "Pending",
          };
        });
      }

      return {
        ...current,
        bills: updatedBills,
        receipts: updatedReceipts,
        nextReceiptNumber: Math.max(
          current.nextReceiptNumber ?? 1,
          savedReceipt.number + 1,
        ),
      };
    });
    setReceiptFormOpen(false);
    setEditingReceipt(null);
    setReceiptFormClientId(undefined);
    setViewingReceipt(savedReceipt);
    notify(`Receipt REC-${String(savedReceipt.number).padStart(4, "0")} saved`);
  };
  const go = (next: View) => { setView(next); setMenu(false); setComposeBill(false); router.push(`/${VIEW_TO_SLUG[next]}`); };
  const activeEmployees = store.employees.filter((item) => item.status === "Active");
  const attendanceEmployees = store.employees.filter((item) => isEmployeeActiveOnDate(item, attendanceDate));
  const activeEmployeeIds = attendanceEmployees.map((employee) => employee.id);
  const attendanceRows = attendanceEmployees.map((employee) => ({ employee, rate: rateOnDate(store.employeeRates, employee.id, attendanceDate), present: attendanceDraft[employee.id] }));
  const employeeRows = store.employees.filter((employee) => `${employee.name} ${rateOnDate(store.employeeRates, employee.id, isoToday())?.location}`.toLowerCase().includes(search.toLowerCase())).map((employee) => ({ employee, rate: rateOnDate(store.employeeRates, employee.id, isoToday()) }));
  const employeeRateHistory = [...store.employeeRates].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  const attendanceVehicles = store.vehicles.filter((vehicle) => vehicle.status !== "Inactive");
  const attendanceVehicleIds = attendanceVehicles.map((vehicle) => vehicle.id);
  const isBookingOngoing = (booking: CampaignBooking) =>
    !booking.stoppedAt &&
    isoToday() >= booking.startDate &&
    isoToday() <= bookingEnd(booking);
  const activeCampaigns = store.campaignBookings.filter(isBookingOngoing);
  const campaignForVehicleOnDate = (vehicleId: number, date: string) =>
    store.campaignBookings
      .flatMap((booking) =>
        booking.vehiclePeriods.map((period) => ({ booking, period })),
      )
      .find(
        ({ booking, period }) =>
          (!booking.stoppedAt || date < booking.stoppedAt) &&
          period.vehicleIds.includes(vehicleId) &&
          period.startDate <= date &&
          period.endDate >= date &&
          booking.startDate <= date &&
          bookingEnd(booking) >= date,
      );
  const normalizedClientSearch = clientSearch.trim().toLowerCase();
  const campaignClientIds = new Set(store.campaignBookings.filter((booking) => clientCampaignFilter === "Ongoing" ? isBookingOngoing(booking) : clientCampaignFilter === "Completed" ? (!isBookingOngoing(booking) && (Boolean(booking.stoppedAt) || isoToday() > bookingEnd(booking))) : false).map((booking) => booking.clientId));
  const matchingClients = store.clients.filter((client) => {
    const matchesSearch = !normalizedClientSearch || `${client.firmName} ${client.ownerName || ""} ${client.mobile || ""} ${client.alternatePhone || ""} ${client.address || ""} ${client.email || ""} ${(client.categories || []).join(" ")}`.toLowerCase().includes(normalizedClientSearch);
    const matchesCategory = clientCategoryFilter === "All" || client.categories.includes(clientCategoryFilter);
    if (clientCampaignFilter === "Search") {
      if (normalizedClientSearch || clientCategoryFilter !== "All") {
        return matchesSearch && matchesCategory;
      }
      const hasActivity =
        store.campaignBookings.some((b) => b.clientId === client.id) ||
        store.bills.some((b) => b.clientId === client.id) ||
        (store.quotations ?? []).some((q) => q.clientId === client.id) ||
        (client.categories && client.categories.length > 0);
      return hasActivity && matchesSearch && matchesCategory;
    }
    return campaignClientIds.has(client.id) && matchesSearch && matchesCategory;
  });
  const visibleClients = matchingClients.slice(0, 100);
  const normalizedCampaignSearch = campaignSearch.trim().toLowerCase();
  const selectedCampaignMonthStart = campaignMonth ? `${campaignMonth}-01` : "";
  const selectedCampaignMonthEnd = campaignMonth ? `${campaignMonth}-${new Date(Number(campaignMonth.slice(0, 4)), Number(campaignMonth.slice(5, 7)), 0).getDate()}` : "";
  const matchingCampaignBookings = [...store.campaignBookings].filter((booking) => {
    const matchesClient = `${booking.client.firmName} ${booking.client.ownerName} ${booking.client.mobile}`.toLowerCase().includes(normalizedCampaignSearch);
    const matchesMonth = !campaignMonth || booking.startDate <= selectedCampaignMonthEnd && bookingEnd(booking) >= selectedCampaignMonthStart;
    return matchesClient && matchesMonth;
  });
  const filteredCampaignBookings = matchingCampaignBookings.sort((left, right) =>
    right.startDate.localeCompare(left.startDate) || right.id - left.id,
  );
  const normalizedLedgerSearch = ledgerSearch.trim().toLowerCase();
  const ledgerClients = store.clients.filter((client) => {
    if (!normalizedLedgerSearch) {
      const hasCampaign = store.campaignBookings.some((booking) => booking.clientId === client.id);
      const hasBill = store.bills.some((bill) => bill.clientId === client.id);
      return hasCampaign || hasBill;
    }
    return `${client.firmName} ${client.ownerName} ${client.mobile} ${client.alternatePhone ?? ""}`.toLowerCase().includes(normalizedLedgerSearch);
  });
  const visibleLedgerClients = ledgerClients.length || !normalizedLedgerSearch
    ? ledgerClients
    : store.clients.filter((c) => `${c.firmName} ${c.ownerName} ${c.mobile}`.toLowerCase().includes(normalizedLedgerSearch));
  const normalizedBillingSearch = billingSearch.trim().toLowerCase();
  const filteredBills = store.bills.filter((bill) => {
    const status = billBalance(bill) === 0 ? "paid" : bill.status === "Overdue" ? "overdue" : "pending";
    return `${bill.number} INV-${String(bill.number).padStart(4, "0")} ${bill.client.firmName} ${bill.client.ownerName} ${bill.client.mobile} ${status}`.toLowerCase().includes(normalizedBillingSearch);
  });
  const currentWeek = weekFor(isoToday());
  const payrollPreviews = store.employees.map((employee) => calculatePayrollRange(store, employee.id, payrollWeek, payrollPeriodEnd));
  const payrollGrossTotal = payrollPreviews.reduce((sum, preview) => sum + Math.max(0, preview.gross + preview.reimbursements - preview.deductions), 0);
  const payrollAdvanceRecoveryTotal = payrollPreviews.reduce((sum, preview) => sum + preview.advanceRecovery, 0);
  const payrollNetTotal = payrollPreviews.reduce((sum, preview) => sum + preview.net, 0);
  const payrollPayoutDate = addDays(payrollPeriodEnd, 1);
  const payrollRemainingAdvanceTotal = store.advances.filter((a) => a.date <= payrollPeriodEnd).reduce((sum, a) => sum + a.amount, 0) - payrollAdvanceRecoveryTotal;
  const payrollRows = payrollPreviews.map((preview) => {
    const overallBalance = calculateEmployeeLedger(store, preview.employeeId).remainingBalance;
    return {
      preview,
      employee: store.employees.find((item) => item.id === preview.employeeId),
      balance: overallBalance,
    };
  });
  const selectPayrollWeek = (date: string) => setPayrollWeek(date);
  const setPayrollRange = (start: string, end: string) => {
    setPayrollWeek(start);
    setPayrollPeriodEnd(end);
  };
  const outstanding = store.bills.reduce((sum, bill) => sum + billBalance(bill), 0) + store.otherBills.reduce((sum, bill) => sum + otherBillBalance(bill), 0);
  const totalBusiness = store.bills.reduce((sum, bill) => sum + bill.total, 0) + store.otherBills.reduce((sum, bill) => sum + bill.total, 0);
  const totalExpenses = store.businessExpenses.reduce((sum, expense) => sum + expense.amount, 0) + store.employeeExpenses.filter((expense) => expense.treatment !== "Employee deduction").reduce((sum, expense) => sum + expense.amount, 0) + store.otherBills.reduce((sum, bill) => sum + otherBillCost(bill), 0);
  const totalSupplierPaid = store.businessExpenses.reduce((sum, expense) => sum + supplierPaid(expense), 0);
  const totalSupplierBalance = store.businessExpenses.reduce((sum, expense) => sum + supplierBalance(expense), 0);
  const totalExpenseProfit = store.businessExpenses.reduce((sum, expense) => sum + expenseProfit(expense), 0);
  const generateCampaignBill = (
    booking: CampaignBooking,
    paymentMode?: PaymentMode,
    options?: {
      billScope: "full" | "monthly" | "custom";
      fromDate: string;
      toDate: string;
      billLabel?: string;
      existingBillId?: number;
      forceNew?: boolean;
    }
  ) => {
    if (!paymentMode) {
      setCampaignBillBooking(booking);
      return;
    }
    const fromDate = options?.fromDate || booking.startDate;
    const toDate =
      options?.toDate ||
      (isoToday() < bookingEnd(booking) ? isoToday() : bookingEnd(booking));
    const billingStartDate = campaignBillingStartDate(store, booking);

    if (
      fromDate > toDate ||
      fromDate < billingStartDate ||
      toDate > bookingEnd(booking)
    ) {
      notify(`Billing range must be between ${fmt(billingStartDate)} and ${fmt(bookingEnd(booking))}.`);
      return;
    }

    const existingBill = options?.existingBillId
      ? store.bills.find((b) => b.id === options.existingBillId)
      : options?.forceNew
        ? undefined
        : findCampaignBillForRange(store, booking, fromDate, toDate);

    if (existingBill) {
      setCampaignBillBooking(null);
      setDraftCampaignBooking(booking);
      setEditingBill(existingBill);
      setBillingClientId(existingBill.clientId);
      setComposeBill(true);
      notify(`Editing existing bill INV-${String(existingBill.number).padStart(4, "0")}`);
      return;
    }

    const vehicleLines: BillVehicleLine[] = booking.vehiclePeriods.flatMap(
      (period, periodIndex) => {
        const effectiveStart =
          period.startDate > fromDate ? period.startDate : fromDate;
        const effectiveEnd = [
          period.endDate,
          bookingEnd(booking),
          toDate,
        ].sort()[0];
        if (effectiveEnd < effectiveStart) return [];
        const bookedDays = inclusiveDays(effectiveStart, effectiveEnd);
        return Array.from({ length: period.quantity }, (_, slotIndex) => {
          const attendanceDates = Array.from(
            { length: bookedDays },
            (_, offset) => addDays(effectiveStart, offset),
          );
          const hasAttendanceRecords = attendanceDates.some((date) =>
            store.campaignAttendance[date]?.[
              campaignSlotKey(booking.id, period.id, slotIndex)
            ] !== undefined ||
            (period.vehicleIds[slotIndex] !== undefined &&
              store.vehicleAttendance[date]?.[period.vehicleIds[slotIndex]] !== undefined),
          );
          const presentDays = hasAttendanceRecords
            ? campaignSlotPresentDays(
            store,
            booking.id,
            period.id,
            slotIndex,
            effectiveStart,
            effectiveEnd,
            period.vehicleIds[slotIndex],
              )
            : bookedDays;
          const lineLabel = options?.billLabel
            ? `${booking.client.firmName} · ${period.type} ${slotIndex + 1} (${options.billLabel})`
            : `${booking.client.firmName} · ${period.type} ${slotIndex + 1}`;
          return {
            id: periodIndex * 100 + slotIndex + 1,
            vehicleId: -(
              booking.id * 10000 +
              period.id * 100 +
              slotIndex +
              1
            ),
            label: lineLabel,
            quantity: 1,
            startDate: effectiveStart,
            endDate: effectiveEnd,
            bookedDays,
            advertisementDays: presentDays,
            offDays: bookedDays - presentDays,
            dailyRate: period.dailyRate,
            driverNames: [],
          };
        });
      },
    );

    const charges: BillCharge[] = booking.facilities.map((facility) => ({
      ...facility,
      amount: facility.quantity * facility.rate,
    }));

    const matchedClient =
      (booking.client?.firmName
        ? store.clients.find(
            (c) =>
              c.firmName.trim().toLowerCase() ===
              booking.client.firmName.trim().toLowerCase(),
          )
        : undefined) ??
      store.clients.find((c) => c.id === booking.clientId);

    const actualClientId = matchedClient?.id ?? booking.clientId;

    const unbilledReceipts = (store.receipts ?? []).filter((r) => {
      if (r.status === "Billed" || r.billId) return false;
      const isClientMatch =
        r.clientId === actualClientId ||
        r.clientId === booking.clientId ||
        (booking.client?.firmName &&
          r.client?.firmName &&
          r.client.firmName.trim().toLowerCase() ===
            booking.client.firmName.trim().toLowerCase());
      return isClientMatch;
    });
    const advanceFromReceipts = unbilledReceipts.reduce(
      (sum, r) => sum + r.amount,
      0,
    );
    const receiptWithLoss = unbilledReceipts.find((r) => (r.lossAmount ?? 0) > 0);
    const receiptLossAmount = unbilledReceipts.reduce((sum, r) => sum + (r.lossAmount ?? 0), 0);
    const receiptWithTds = unbilledReceipts.find((r) => (r.tdsAmount ?? 0) > 0);
    const receiptTdsAmount = unbilledReceipts.reduce((sum, r) => sum + (r.tdsAmount ?? 0), 0);
    const billTotal = calculateBillTotal(vehicleLines, charges);

    const bill: Bill = {
      id: nextId(store.bills),
      number: nextBillNumber(store.bills, store.nextBillNumber),
      billDate: isoToday(),
      clientId: actualClientId,
      client: matchedClient
        ? {
            firmName: matchedClient.firmName,
            ownerName: matchedClient.ownerName,
            address: matchedClient.address,
            mobile: matchedClient.mobile,
            email: matchedClient.email,
          }
        : booking.client,
      vehicleLines,
      charges,
      advanceReceived: advanceFromReceipts,
      paymentMode,
      payments: [],
      ...(receiptLossAmount > 0 ? { lossAmount: receiptLossAmount, lossReason: receiptWithLoss?.lossReason, lossDate: receiptWithLoss?.lossDate } : {}),
      ...(receiptTdsAmount > 0 ? { tdsAmount: receiptTdsAmount, tdsNote: receiptWithTds?.tdsNote, tdsDate: receiptWithTds?.tdsDate } : {}),
      total: billTotal,
      status: (advanceFromReceipts + receiptLossAmount + receiptTdsAmount) >= billTotal ? "Paid" : "Pending",
    };
    setCampaignBillBooking(null);
    setDraftCampaignBooking(booking);
    setEditingBill(bill);
    setBillingClientId(actualClientId);
    setComposeBill(true);
  };
  const setPayrollStatus = (preview: (typeof payrollPreviews)[number], status: "Pending" | "Paid", paidAmount?: number) => {
    setStore((current) => {
      const existing = current.payrollPayments.find((payment) =>
        payment.employeeId === preview.employeeId &&
        ((payment.periodStart === preview.periodStart && payment.periodEnd === preview.periodEnd) ||
         payment.periodStart === preview.periodStart)
      );
      const actualPaid = paidAmount !== undefined ? paidAmount : status === "Paid" ? preview.net : (existing?.paidAmount ?? 0);
      const isFullPaid = actualPaid >= preview.net;
      const payment: PayrollPayment = {
        ...preview,
        id: existing?.id ?? nextId(current.payrollPayments),
        periodStart: preview.periodStart,
        periodEnd: preview.periodEnd,
        payoutDate: preview.payoutDate,
        status: isFullPaid ? "Paid" : "Pending",
        paidAmount: actualPaid,
        ...(isFullPaid ? { paidAt: existing?.paidAt ?? isoToday() } : {}),
      };
      const payrollPayments = [
        ...current.payrollPayments.filter((item) => item.id !== payment.id && !(item.employeeId === preview.employeeId && ((item.periodStart === preview.periodStart && item.periodEnd === preview.periodEnd) || item.periodStart === preview.periodStart))),
        payment
      ];
      const paidRecoveries = new Map(current.employees.map((employee) => [
        employee.id,
        payrollPayments
          .filter((item) => item.employeeId === employee.id && (item.status === "Paid" || (item.paidAmount ?? 0) >= item.net || (item.advanceRecovery ?? 0) > 0))
          .reduce((sum, item) => sum + item.advanceRecovery, 0)
      ]));
      const advances = current.advances.map((advanceItem) => {
        const earlierAmount = current.advances.filter((item) => item.employeeId === advanceItem.employeeId && (item.date < advanceItem.date || (item.date === advanceItem.date && item.id < advanceItem.id))).reduce((sum, item) => sum + item.amount, 0);
        return { ...advanceItem, recovered: Math.min(advanceItem.amount, Math.max(0, (paidRecoveries.get(advanceItem.employeeId) ?? 0) - earlierAmount)) };
      });
      return { ...current, payrollPayments, advances };
    });
    notify(`Salary ${paidAmount !== undefined ? `payment of ${money(paidAmount)} saved` : `marked ${status.toLowerCase()}`}`);
  };
  const exportPayroll = () => {
    const rows = [
      [
        "Employee",
        "Period from",
        "Period to",
        "Days in Period",
        "Present days",
        "Absent days",
        "Gross Salary Earned",
        "Advances Given",
        "Deducted from Advance",
        "Carry Forward Balance",
        "Status",
      ],
      ...payrollRows.map(({ preview, employee, balance }) => {
        const empEarned = Math.max(0, preview.gross + preview.reimbursements - preview.deductions);
        const empAdvances = store.advances
          .filter((a) => a.employeeId === preview.employeeId && a.date <= payrollPeriodEnd)
          .reduce((sum, a) => sum + a.amount, 0);
        const deducted = Math.min(empAdvances, empEarned);
        const bal = empEarned - empAdvances;
        return [
          employee?.name ?? "",
          preview.periodStart,
          preview.periodEnd,
          String(preview.totalDays),
          String(preview.presentDays),
          String(preview.absentDays),
          String(empEarned),
          String(empAdvances),
          String(deducted),
          String(bal),
          bal > 0 ? "Salary Due" : bal < 0 ? "Advance Due" : "Settled",
        ];
      }),
    ];
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    link.download = `salary-advance-${payrollWeek}-to-${payrollPeriodEnd}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };
  const releasePayroll = () => {
    const firstPaymentId = nextId(store.payrollPayments);
    const payments: PayrollPayment[] = payrollPreviews.map((preview, index) => {
      const existing = store.payrollPayments.find((item) => item.employeeId === preview.employeeId && item.periodStart === payrollWeek);
      return {
        ...preview,
        id: existing?.id ?? firstPaymentId + index,
        status: "Paid" as const,
        paidAmount: preview.net,
        paidAt: existing?.paidAt ?? isoToday(),
      };
    });
    const updatedPayrollPayments = [...store.payrollPayments.filter((item) => item.periodStart !== payrollWeek), ...payments];
    const paidRecoveries = new Map(
      store.employees.map((employee) => [
        employee.id,
        updatedPayrollPayments
          .filter((item) => item.employeeId === employee.id && (item.status === "Paid" || (item.paidAmount ?? 0) >= item.net))
          .reduce((sum, item) => sum + item.advanceRecovery, 0),
      ])
    );
    setStore((current) => ({
      ...current,
      payrollPayments: updatedPayrollPayments,
      advances: current.advances.map((advanceItem) => {
        const totalRecovery = paidRecoveries.get(advanceItem.employeeId) ?? 0;
        const earlier = current.advances.filter((item) => item.employeeId === advanceItem.employeeId && (item.date < advanceItem.date || (item.date === advanceItem.date && item.id < advanceItem.id))).reduce((sum, item) => sum + item.amount, 0);
        return { ...advanceItem, recovered: Math.min(advanceItem.amount, Math.max(0, totalRecovery - earlier)) };
      }),
    }));
    notify(`All salaries marked paid for period ${fmt(payrollWeek)} – ${fmt(payrollPeriodEnd)}`);
  };
  let reportStart = `${isoToday().slice(0, 7)}-01`;
  let reportEnd = isoToday();

  if (reportPeriod === "Month") {
    const [yStr, mStr] = reportMonth.split("-");
    const yearNum = Number(yStr) || Number(isoToday().slice(0, 4));
    const monthNum = Number(mStr) || Number(isoToday().slice(5, 7));
    const lastDay = new Date(yearNum, monthNum, 0).getDate();
    reportStart = `${yearNum}-${String(monthNum).padStart(2, "0")}-01`;
    reportEnd = `${yearNum}-${String(monthNum).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  } else if (reportPeriod === "Quarter") {
    const qStartMonth = (reportQuarter - 1) * 3 + 1;
    const qEndMonth = reportQuarter * 3;
    const lastDay = new Date(reportQuarterYear, qEndMonth, 0).getDate();
    reportStart = `${reportQuarterYear}-${String(qStartMonth).padStart(2, "0")}-01`;
    reportEnd = `${reportQuarterYear}-${String(qEndMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  } else if (reportPeriod === "Year") {
    reportStart = `${reportYear}-01-01`;
    reportEnd = `${reportYear}-12-31`;
  } else if (reportPeriod === "Date range") {
    reportStart = reportFrom <= reportTo ? reportFrom : reportTo;
    reportEnd = reportFrom <= reportTo ? reportTo : reportFrom;
  }

  const isBillInPeriod = (bill: Bill) => {
    if (bill.billDate >= reportStart && bill.billDate <= reportEnd) return true;
    if (bill.vehicleLines && bill.vehicleLines.length > 0) {
      if (bill.vehicleLines.some((line) => line.startDate <= reportEnd && line.endDate >= reportStart)) {
        return true;
      }
    }
    return false;
  };

  const reportBills = store.bills.filter(isBillInPeriod);
  const reportOtherBills = store.otherBills.filter((bill) => bill.billDate >= reportStart && bill.billDate <= reportEnd);
  const reportOtherBillExpenses: FleetStore["businessExpenses"] = reportOtherBills.map((bill) => ({
    id: -bill.id,
    date: bill.billDate,
    category: bill.category === "Other" ? "Miscellaneous" : bill.category,
    description: bill.items.map((item) => item.description).filter(Boolean).join(", ") || `${bill.category} bill`,
    purpose: `${bill.category} bill #${String(bill.number).padStart(4, "0")}`,
    paidTo: "Paper / calendar supplier",
    reference: "",
    amount: otherBillCost(bill),
    clientId: bill.clientId,
    clientName: bill.client.firmName,
    clientBillingAmount: bill.total,
    paidAmount: otherBillCost(bill),
  }));

  const reportExpenses = [
    ...store.businessExpenses.filter((expense) => expense.date >= reportStart && expense.date <= reportEnd),
    ...reportOtherBillExpenses,
  ];
  const reportEmployeeExpenses = store.employeeExpenses.filter(
    (expense) => expense.date >= reportStart && expense.date <= reportEnd && expense.treatment !== "Employee deduction",
  );
  const reportPayroll = store.payrollPayments.filter(
    (payment) => payment.status === "Paid" && payment.paidAt && payment.paidAt >= reportStart && payment.paidAt <= reportEnd,
  );

  const calcWorkforceAttendanceCharges = (start: string, end: string) => {
    let total = 0;
    let curr = start;
    while (curr <= end) {
      const dayAttendance = store.attendance[curr];
      if (dayAttendance) {
        const [y, m] = curr.split("-").map(Number);
        const daysInMonth = new Date(y, m, 0).getDate();
        for (const employee of store.employees) {
          if (dayAttendance[employee.id] === true) {
            const rateInfo = rateOnDate(store.employeeRates, employee.id, curr) ?? store.employeeRates.find((r) => r.employeeId === employee.id);
            const dailyRate = rateInfo?.dailyRate ?? 0;
            const monthlyDailyBase = employee.monthlySalary > 0 ? Math.round(employee.monthlySalary / daysInMonth) : 0;
            total += (dailyRate + monthlyDailyBase);
          }
        }
      }
      curr = addDays(curr, 1);
    }
    return total;
  };

  const reportWorkforceAttendanceItems: FleetStore["businessExpenses"] = store.employees.map((employee) => {
    let earned = 0;
    let presentDays = 0;
    let curr = reportStart;
    while (curr <= reportEnd) {
      if (store.attendance[curr]?.[employee.id] === true) {
        const [y, m] = curr.split("-").map(Number);
        const daysInMonth = new Date(y, m, 0).getDate();
        const rateInfo = rateOnDate(store.employeeRates, employee.id, curr) ?? store.employeeRates.find((r) => r.employeeId === employee.id);
        const dailyRate = rateInfo?.dailyRate ?? 0;
        const monthlyDailyBase = employee.monthlySalary > 0 ? Math.round(employee.monthlySalary / daysInMonth) : 0;
        earned += (dailyRate + monthlyDailyBase);
        presentDays++;
      }
      curr = addDays(curr, 1);
    }

    return {
      id: 900000 + employee.id,
      date: reportEnd,
      category: "Self stay" as BusinessExpenseCategory,
      description: `${employee.name} (${presentDays} days attendance)`,
      purpose: `Workforce wages for ${fmt(reportStart)} to ${fmt(reportEnd)}`,
      paidTo: employee.name,
      reference: "Wardha",
      amount: earned,
      clientBillingAmount: 0,
      paidAmount: earned,
    };
  }).filter((item) => item.amount > 0 && !reportPayroll.some((p) => p.employeeId === item.id - 900000));

  const reportSalaryExpenses: FleetStore["businessExpenses"] = [
    ...reportPayroll.map((payment) => ({
      id: payment.id,
      date: payment.paidAt ?? payment.payoutDate,
      category: "Self stay" as BusinessExpenseCategory,
      description: store.employees.find((employee) => employee.id === payment.employeeId)?.name ?? "Employee salary",
      purpose: `${fmt(payment.periodStart)} to ${fmt(payment.periodEnd)}`,
      paidTo: "Employee salary",
      reference: "",
      amount: payment.net,
      clientBillingAmount: 0,
      paidAmount: payment.net,
    })),
    ...reportWorkforceAttendanceItems,
  ];

  const totalSalaryCost = reportSalaryExpenses.reduce((sum, item) => sum + item.amount, 0);

  const reportRevenue = reportBills.reduce((sum, item) => sum + item.total, 0) + reportOtherBills.reduce((sum, item) => sum + item.total, 0);
  const reportOutstanding = reportBills.reduce((sum, bill) => sum + billBalance(bill), 0) + reportOtherBills.reduce((sum, bill) => sum + otherBillBalance(bill), 0);
  const reportTotalExpenses = reportExpenses.reduce((sum, item) => sum + item.amount, 0) + reportEmployeeExpenses.reduce((sum, item) => sum + item.amount, 0) + totalSalaryCost;

  const getCategoryClientBilling = (cat: ReportProfitCategory) => {
    if (cat === "All") {
      return reportRevenue;
    }
    if (cat === "Printing") {
      const billCharges = reportBills.reduce((sum, b) => sum + b.charges.filter((c) => c.category === "Banner / printing").reduce((s, c) => s + c.amount, 0), 0);
      const expenseBilling = reportExpenses.filter((e) => e.category === "Printing").reduce((sum, e) => sum + expenseClientBilling(e), 0);
      return billCharges + expenseBilling;
    }
    if (cat === "Pasting") {
      const billCharges = reportBills.reduce((sum, b) => sum + b.charges.filter((c) => c.category === "Pasting").reduce((s, c) => s + c.amount, 0), 0);
      const expenseBilling = reportExpenses.filter((e) => e.category === "Pasting").reduce((sum, e) => sum + expenseClientBilling(e), 0);
      return billCharges + expenseBilling;
    }
    if (cat === "Recording") {
      const billCharges = reportBills.reduce((sum, b) => sum + b.charges.filter((c) => c.category === "Recording").reduce((s, c) => s + c.amount, 0), 0);
      const expenseBilling = reportExpenses.filter((e) => e.category === "Recording").reduce((sum, e) => sum + expenseClientBilling(e), 0);
      return billCharges + expenseBilling;
    }
    if (cat === "Paper" || cat === "Calendar" || cat === "Pamphlet") {
      return reportOtherBills.filter((b) => b.category === cat).reduce((sum, b) => sum + b.total, 0);
    }
    if (cat === "Self travel" || cat === "Self stay") {
      return 0;
    }
    return reportExpenses.filter((e) => e.category === cat).reduce((sum, e) => sum + expenseClientBilling(e), 0);
  };

  const getCategorySupplierCost = (cat: ReportProfitCategory) => {
    if (cat === "All") {
      return reportTotalExpenses;
    }
    if (cat === "Self stay") {
      return totalSalaryCost;
    }
    if (cat === "Paper" || cat === "Calendar" || cat === "Pamphlet") {
      return reportOtherBills.filter((b) => b.category === cat).reduce((sum, b) => sum + otherBillCost(b), 0) + reportExpenses.filter((e) => e.category === cat).reduce((sum, e) => sum + e.amount, 0);
    }
    return reportExpenses.filter((e) => matchesReportCategory(e, cat)).reduce((sum, e) => sum + e.amount, 0);
  };

  const reportCategoryClientBilling = getCategoryClientBilling(reportProfitCategory);
  const reportCategorySupplierCost = getCategorySupplierCost(reportProfitCategory);
  const reportCategoryProfit = reportCategoryClientBilling - reportCategorySupplierCost;

  const reportCategoryExpenses = reportProfitCategory === "Self stay"
    ? reportSalaryExpenses
    : reportExpenses.filter((expense) => matchesReportCategory(expense, reportProfitCategory));

  const reportCategoryRecordCount = reportProfitCategory === "All"
    ? reportBills.length + reportOtherBills.length + reportExpenses.length + reportSalaryExpenses.length
    : reportCategoryExpenses.length;

  const reportProfitBreakdown = reportProfitCategories.map((category) => {
    const billing = getCategoryClientBilling(category.value);
    const cost = getCategorySupplierCost(category.value);
    const profit = billing - cost;
    const records = category.value === "Self stay"
      ? reportSalaryExpenses
      : reportExpenses.filter((expense) => matchesReportCategory(expense, category.value));
    return { ...category, records, profit };
  });

  const reportClientChart = store.clients.map((client) => ({
    label: client.firmName,
    value: reportBills.filter((bill) => bill.clientId === client.id).reduce((sum, bill) => sum + bill.total, 0) + reportOtherBills.filter((bill) => bill.clientId === client.id).reduce((sum, bill) => sum + bill.total, 0),
  })).filter((item) => item.value > 0);

  const graphTotalDays = inclusiveDays(reportStart, reportEnd);
  const graphBucketCount = reportPeriod === "Month" ? 4 : reportPeriod === "Quarter" ? 6 : reportPeriod === "Year" ? 12 : graphTotalDays <= 31 ? Math.min(7, graphTotalDays) : graphTotalDays <= 120 ? 8 : 12;
  const reportTrend = Array.from({ length: graphBucketCount }, (_, index) => {
    const start = addDays(reportStart, Math.floor(index * graphTotalDays / graphBucketCount));
    const end = index === graphBucketCount - 1 ? reportEnd : addDays(reportStart, Math.floor((index + 1) * graphTotalDays / graphBucketCount) - 1);
    const revenue = reportBills.filter((item) => (item.billDate >= start && item.billDate <= end) || item.vehicleLines?.some((l) => l.startDate <= end && l.endDate >= start)).reduce((sum, item) => sum + item.total, 0) + reportOtherBills.filter((item) => item.billDate >= start && item.billDate <= end).reduce((sum, item) => sum + item.total, 0);
    const periodWorkforceSalary = calcWorkforceAttendanceCharges(start, end);
    const expenses = reportExpenses.filter((item) => item.date >= start && item.date <= end).reduce((sum, item) => sum + item.amount, 0) + reportEmployeeExpenses.filter((item) => item.date >= start && item.date <= end).reduce((sum, item) => sum + item.amount, 0) + periodWorkforceSalary;
    return { label: reportPeriod === "Year" ? new Date(`${start}T00:00:00`).toLocaleDateString("en-IN", { month: "short" }) : `${fmt(start).split(" ")[0]} ${fmt(start).split(" ")[1]}`, revenue, expenses };
  });

  const pendingPayrollCount = store.payrollPayments.filter((payment) => payment.status === "Pending").length;

  if (composeBill) return <BillingComposer store={store} initialClientId={billingClientId} bill={editingBill} campaignBooking={draftCampaignBooking} cancel={() => { setComposeBill(false); setEditingBill(null); setDraftCampaignBooking(null); }} save={(bill, appliedReceiptIds, carriedBillIds) => {
    const isExisting = store.bills.some((item) => item.id === bill.id);
    const receiptIdsToBill = new Set(appliedReceiptIds ?? []);
    const carriedIdsSet = new Set(carriedBillIds ?? []);
    setStore((current) => {
      let updatedBills = current.bills.map((item) => {
        if (item.id === bill.id) return bill;
        if (carriedIdsSet.has(item.id)) {
          return { ...item, carriedToBillNumber: bill.number };
        }
        if (isExisting && item.carriedToBillNumber === bill.number && !carriedIdsSet.has(item.id)) {
          return { ...item, carriedToBillNumber: undefined };
        }
        return item;
      });
      if (!isExisting) {
        updatedBills = [...updatedBills, bill];
      }
      return {
        ...current,
        bills: updatedBills,
        nextBillNumber: isExisting ? current.nextBillNumber : bill.number + 1,
        campaignBookings: draftCampaignBooking ? current.campaignBookings.map((item) => item.id === draftCampaignBooking.id ? { ...item, generatedBillId: bill.id } : item) : current.campaignBookings,
        receipts: (current.receipts ?? []).map((r) => {
          if (receiptIdsToBill.has(r.id)) {
            return { ...r, status: "Billed" as const, billId: bill.id, billNumber: bill.number };
          }
          if (isExisting && r.billId === bill.id && !receiptIdsToBill.has(r.id)) {
            return { ...r, status: "Unbilled" as const, billId: undefined, billNumber: undefined };
          }
          return r;
        }),
      };
    });
    setComposeBill(false);
    setEditingBill(null);
    setDraftCampaignBooking(null);
    setInvoice(bill);
    notify("Bill saved and receipt ready");
  }}/>;
  if (composeQuotation) return <QuotationComposer store={store} cancel={() => setComposeQuotation(false)} preview={(quotation) => { setComposeQuotation(false); setQuotationDraft(quotation); }}/>;
  if (quotationDraft) return <Invoice bill={quotationDraft} store={store} quotation close={() => setQuotationDraft(null)}/>;
  if (campaignBillBooking)
    return (
      <>
        <CampaignBillModeModal
          booking={campaignBillBooking}
          store={store}
          close={() => setCampaignBillBooking(null)}
          generate={(paymentMode, options) => generateCampaignBill(campaignBillBooking, paymentMode, options)}
          viewBill={(bill) => {
            setCampaignBillBooking(null);
            setInvoice(bill);
          }}
          onEditExisting={(bill) => {
            setCampaignBillBooking(null);
            setDraftCampaignBooking(campaignBillBooking);
            setEditingBill(bill);
            setBillingClientId(bill.clientId);
            setComposeBill(true);
            notify(`Editing existing bill INV-${String(bill.number).padStart(4, "0")}`);
          }}
          recordLoss={(bill) => setLossBill(bill)}
          generateReceipt={openCreateReceipt}
          viewReceipt={(r) => setViewingReceipt(r)}
          editReceipt={openEditReceipt}
          removeReceipt={removeReceipt}
        />
        {receiptFormOpen && (
          <ClientReceiptFormModal
            store={store}
            receipt={editingReceipt}
            initialClientId={receiptFormClientId}
            close={() => {
              setReceiptFormOpen(false);
              setEditingReceipt(null);
              setReceiptFormClientId(null);
            }}
            save={saveReceipt}
            remove={removeReceipt}
          />
        )}
        {viewingReceipt && (
          <ClientReceiptViewModal
            receipt={viewingReceipt}
            store={store}
            close={() => setViewingReceipt(null)}
            edit={() => {
              const target = viewingReceipt;
              setViewingReceipt(null);
              openEditReceipt(target);
            }}
            remove={removeReceipt}
          />
        )}
      </>
    );
  if (quotationBooking) return <CampaignQuotation booking={quotationBooking} store={store} close={() => setQuotationBooking(null)}/>;
  if (employeeRecordId) return <EmployeeRecordModal store={store} employeeId={employeeRecordId} close={() => setEmployeeRecordId(null)}/>;
  if (advanceHistoryEmployeeId)
    return (
      <EmployeeAdvanceHistoryModal
        store={store}
        employeeId={advanceHistoryEmployeeId}
        close={() => setAdvanceHistoryEmployeeId(null)}
        editAdvance={(advanceId) => {
          setAdvanceHistoryEmployeeId(null);
          setEditingAdvanceId(advanceId);
          setDialog("advance");
        }}
      />
    );

  const recordViewShell = (content: React.ReactNode) => (
    <OperationsShell
      menu={menu}
      setMenu={setMenu}
      openNavSections={openNavSections}
      setOpenNavSections={setOpenNavSections}
      view={view}
      go={go}
      pendingPayrollCount={pendingPayrollCount}
      dialogContent={
        dialog && (
          <EntryForm
            dialog={dialog}
            store={store}
            employeeId={editingEmployeeId}
            clientId={editingClientId}
            vehicleId={editingVehicleId}
            advanceId={editingAdvanceId}
            close={() => {
              setDialog(null);
              setEditingAdvanceId(null);
            }}
            commit={(updated, msg) => {
              setEditingAdvanceId(null);
              commit(updated, msg);
            }}
          />
        )
      }
    >
      {content}
    </OperationsShell>
  );
  if (view === "otherBilling") return recordViewShell(<OtherBillsView store={store} setStore={setStore} notify={notify}/>);
  if (view === "otherBillLedgers") return recordViewShell(<OtherBillLedgersView store={store} setStore={setStore} notify={notify}/>);
  if (view === "maintenanceLedger") return recordViewShell(<MaintenanceManager store={store} setStore={setStore} notify={notify} remove={remove}/>);
  if (view === "supplierProfiles") return recordViewShell(<SupplierCardsView store={store} setStore={setStore} notify={notify} remove={remove}/>);
  if (view === "selfExpenses") return recordViewShell(<EditableSelfExpensesView store={store} setStore={setStore} notify={notify}/>);
  if (view === "maintenance") {
    const categories: { value: BusinessExpenseCategory; label: string; icon: typeof Wrench }[] = [{ value: "Printing", label: "Banner printing", icon: Printer }, { value: "Pasting", label: "Pasting", icon: FileText }, { value: "Recording", label: "Recording", icon: ReceiptText }, { value: "Purchase", label: "Purchase", icon: WalletCards }, { value: "Labour charges", label: "Labour charges", icon: UsersRound }, { value: "Pamphlet printing", label: "Pamphlet printing", icon: Printer }, { value: "Pamphlet distribution", label: "Pamphlet distribution", icon: FileText }];
    const categoryValues = new Set<BusinessExpenseCategory>(categories.map((category) => category.value));
    const records = store.businessExpenses.filter((expense) => categoryValues.has(expense.category)).sort((left, right) => right.date.localeCompare(left.date));
    const supplierTotal = records.reduce((sum, expense) => sum + expense.amount, 0), paidTotal = records.reduce((sum, expense) => sum + supplierPaid(expense), 0), balanceTotal = records.reduce((sum, expense) => sum + supplierBalance(expense), 0);
    return recordViewShell(<><PageHead title="Maintenance payments & ledger" detail="Categorise work and keep every supplier, purchase, and labour payment" action="Add maintenance work" onAction={() => setMaintenanceEntryCategory("Printing")}/><section className="op-account-grid">{categories.map((category) => { const Icon = category.icon, total = records.filter((expense) => expense.category === category.value).reduce((sum, expense) => sum + expense.amount, 0); return <article key={category.value}><Icon/><span>{category.label}</span><strong>{money(total)}</strong></article>; })}</section><section className="op-metrics three"><Metric label="Total bills" value={money(supplierTotal)} detail={`${records.length} maintenance records`} icon={ReceiptText}/><Metric label="Total paid" value={money(paidTotal)} detail="Opening and installment payments" icon={Check}/><Metric label="Outstanding" value={money(balanceTotal)} detail="Remaining maintenance balance" icon={WalletCards}/></section><section className="op-account-ledger"><div className="op-section-title"><div><h2>Maintenance payment ledger</h2><p>Each work record keeps its complete payment history.</p></div></div>{records.length ? records.map((expense) => <article className="op-account-entry" key={expense.id}><header><div><b>{expense.description}</b><span>{expense.category === "Printing" ? "Banner printing" : expense.category} · {expense.clientName || "Internal work"} · {fmt(expense.date)}</span></div><div><b>{money(expense.amount)} bill</b><strong>{money(supplierBalance(expense))} balance</strong></div></header><p>{expense.paidTo || "Supplier not specified"}{expense.reference ? ` · ${expense.reference}` : ""}</p><div className="op-installment-list">{expense.paidAmount && expense.paidAmount > 0 ? <span><b>{fmt(expense.paidDate ?? expense.date)}</b>Opening payment<strong>{money(expense.paidAmount)}</strong><button className="op-icon" title="Print receipt" style={{ marginLeft: "8px" }} onClick={() => setReceiptModal({ paidTo: expense.paidTo || "Supplier", description: expense.description, category: expense.category, payment: { date: expense.paidDate ?? expense.date, amount: expense.paidAmount!, mode: "Cash" } })}><Printer size={14}/></button></span> : null}{(expense.payments ?? []).map((payment) => <span key={payment.id}><b>{fmt(payment.date)}</b>{payment.mode ? `${payment.mode} · ` : ""}{payment.reference || payment.note || "Installment"}<strong>{money(payment.amount)}</strong><button className="op-icon" title="Print receipt" style={{ marginLeft: "8px" }} onClick={() => setReceiptModal({ paidTo: expense.paidTo || "Supplier", description: expense.description, category: expense.category, payment })}><Printer size={14}/></button></span>)}</div><footer className="op-maintenance-actions">{supplierBalance(expense) > 0 && <Button secondary onClick={() => setMaintenancePaymentExpense(expense)}><Banknote size={16}/>Add payment</Button>}<button className="op-icon" title="Delete record" onClick={() => remove("businessExpenses", expense.id)}><Trash2 size={16}/></button></footer></article>) : <div className="op-empty-state"><Wrench/><h2>No maintenance records</h2><p>Add work and choose one of the five maintenance categories to start the ledger.</p></div>}</section>{maintenanceEntryCategory && <MaintenanceEntryForm store={store} close={() => setMaintenanceEntryCategory(undefined)} save={(expense) => { setStore((current) => ({ ...current, businessExpenses: [...current.businessExpenses, expense] })); setMaintenanceEntryCategory(undefined); notify("Maintenance record saved"); }} saveMany={(expenses) => { setStore((current) => { const baseId = nextId(current.businessExpenses); return { ...current, businessExpenses: [...current.businessExpenses, ...expenses.map((item, idx) => ({ ...item, id: baseId + idx }))] }; }); setMaintenanceEntryCategory(undefined); notify(expenses.length > 1 ? `${expenses.length} maintenance records saved` : "Maintenance record saved"); }}/>} {maintenancePaymentExpense && <SupplierPaymentModal expense={maintenancePaymentExpense} close={() => setMaintenancePaymentExpense(null)} save={(date, paidAmount, mode, reference, note) => { setStore((current) => ({ ...current, businessExpenses: current.businessExpenses.map((expense) => expense.id === maintenancePaymentExpense.id ? { ...expense, payments: [...(expense.payments ?? []), { id: nextId(expense.payments ?? []), date, amount: paidAmount, mode, reference, note }] } : expense) })); setMaintenancePaymentExpense(null); notify("Maintenance payment recorded"); }}/>} {receiptModal && <MaintenancePaymentReceiptModal store={store} paidTo={receiptModal.paidTo} description={receiptModal.description} category={receiptModal.category} payment={receiptModal.payment} close={() => setReceiptModal(null)} opacity-100/>}</>);
  }
  const maintenanceSections: { view: View; label: string; category: BusinessExpenseCategory; icon: typeof Wrench }[] = [
    { view: "bannerPrinting", label: "Banner printing", category: "Printing", icon: Printer },
    { view: "pasting", label: "Pasting", category: "Pasting", icon: FileText },
    { view: "recording", label: "Recording", category: "Recording", icon: ReceiptText },
    { view: "purchase", label: "Purchase", category: "Purchase", icon: WalletCards },
    { view: "labourCharges", label: "Labour charges", category: "Labour charges", icon: UsersRound },
  ];
  const selectedMaintenance = maintenanceSections.find((section) => section.view === view);
  if (view === "maintenanceProfile" || selectedMaintenance) {
    const records = selectedMaintenance ? store.businessExpenses.filter((expense) => expense.category === selectedMaintenance.category) : store.businessExpenses.filter((expense) => maintenanceSections.some((section) => section.category === expense.category) || expense.category === "Maintenance");
    const title = selectedMaintenance?.label ?? "Maintenance profile";
    const entryCategory = selectedMaintenance?.category ?? "Maintenance";
    const supplierTotal = records.reduce((sum, expense) => sum + expense.amount, 0);
    const paidTotal = records.reduce((sum, expense) => sum + supplierPaid(expense), 0);
    const balanceTotal = records.reduce((sum, expense) => sum + supplierBalance(expense), 0);
    return recordViewShell(<><PageHead title={title} detail={selectedMaintenance ? `Maintain ${selectedMaintenance.label.toLowerCase()} work, supplier payments, and balances` : "Summary of printing, pasting, recording, purchases, and labour charges"} action={`Add ${selectedMaintenance?.label.toLowerCase() ?? "maintenance"}`} onAction={() => setMaintenanceEntryCategory(entryCategory)}/>{view === "maintenanceProfile" && <section className="op-account-grid">{maintenanceSections.map((section) => { const Icon = section.icon; const total = store.businessExpenses.filter((expense) => expense.category === section.category).reduce((sum, expense) => sum + expense.amount, 0); return <article key={section.category}><Icon/><span>{section.label}</span><strong>{money(total)}</strong></article>; })}</section>}<section className="op-metrics three"><Metric label="Supplier bills" value={money(supplierTotal)} detail={`${records.length} records`} icon={ReceiptText}/><Metric label="Paid" value={money(paidTotal)} detail="Payments recorded" icon={Check}/><Metric label="Balance" value={money(balanceTotal)} detail="Still payable" icon={WalletCards}/></section>{records.length ? <Table headers={["Date", "Client / party", "Work / item", "Supplier / worker", "Quantity", "Bill", "Paid", "Balance", ""]}>{[...records].sort((left, right) => right.date.localeCompare(left.date)).map((expense) => <Row key={expense.id}><span>{fmt(expense.date)}</span><span>{expense.clientName || "Internal work"}</span><b>{expense.description}<small>{expense.purpose}</small></b><span>{expense.paidTo || "Not specified"}<small>{expense.reference}</small></span><span>{expense.quantity ? `${expense.quantity} ${expense.unit || "units"}` : "—"}</span><strong>{money(expense.amount)}</strong><span>{money(supplierPaid(expense))}</span><strong>{money(supplierBalance(expense))}</strong><Actions remove={() => remove("businessExpenses", expense.id)}/></Row>)}</Table> : <div className="op-empty-state"><Wrench/><h2>No {title.toLowerCase()} records</h2><p>Add the first record to maintain supplier, worker, payment, and balance details.</p></div>}{maintenanceEntryCategory && <MaintenanceEntryForm category={maintenanceEntryCategory} store={store} close={() => setMaintenanceEntryCategory(undefined)} save={(expense) => { setStore((current) => ({ ...current, businessExpenses: [...current.businessExpenses, expense] })); setMaintenanceEntryCategory(undefined); notify("Maintenance record saved"); }} saveMany={(expenses) => { setStore((current) => { const baseId = nextId(current.businessExpenses); return { ...current, businessExpenses: [...current.businessExpenses, ...expenses.map((item, idx) => ({ ...item, id: baseId + idx }))] }; }); setMaintenanceEntryCategory(undefined); notify(expenses.length > 1 ? `${expenses.length} maintenance records saved` : "Maintenance record saved"); }}/>}</>);
  }
  if (view === "employeeExpenses") {
    const expenseTotal = store.employeeExpenses.reduce((sum, expense) => sum + expense.amount, 0);
    const reimbursementTotal = store.employeeExpenses.filter((expense) => expense.treatment === "Employee reimbursement").reduce((sum, expense) => sum + expense.amount, 0);
    const deductionTotal = store.employeeExpenses.filter((expense) => expense.treatment === "Employee deduction").reduce((sum, expense) => sum + expense.amount, 0);
    return recordViewShell(<><PageHead title="Employee expenses" detail="Maintain reimbursements, deductions, and company-paid employee costs" action="Add expense" onAction={() => setDialog("employeeExpense")}/><section className="op-metrics three"><Metric label="Total recorded" value={money(expenseTotal)} detail={`${store.employeeExpenses.length} expense records`} icon={ReceiptText}/><Metric label="To reimburse" value={money(reimbursementTotal)} detail="Added to employee salary" icon={WalletCards}/><Metric label="Salary deductions" value={money(deductionTotal)} detail="Deducted from employee salary" icon={Banknote}/></section>{store.employeeExpenses.length ? <Table headers={["Date", "Employee", "Category", "Details", "Salary treatment", "Amount", ""]}>{[...store.employeeExpenses].sort((left, right) => right.date.localeCompare(left.date)).map((expense) => <Row key={expense.id}><span>{fmt(expense.date)}</span><b>{store.employees.find((employee) => employee.id === expense.employeeId)?.name ?? expense.employeeName ?? "Unassigned employee"}</b><span>{expense.category}</span><span>{expense.description}</span><Status>{expense.treatment}</Status><strong>{money(expense.amount)}</strong><Actions remove={() => { if (!window.confirm("Delete this employee expense?")) return; setStore((current) => ({ ...current, employeeExpenses: current.employeeExpenses.filter((item) => item.id !== expense.id) })); }}/></Row>)}</Table> : <div className="op-empty-state"><ReceiptText/><h2>No employee expenses</h2><p>Add an expense to include it in salary calculations and retain its history.</p></div>}</>);
  }
  if (view === "employeeAdvances") {
    const allAdvancesWithRecoveries = getEmployeeAdvancesWithRecoveries(store);
    const advanceTotal = allAdvancesWithRecoveries.reduce((sum, advance) => sum + advance.amount, 0);
    const recoveredTotal = allAdvancesWithRecoveries.reduce((sum, advance) => sum + advance.recovered, 0);
    const advanceBalance = Math.max(0, advanceTotal - recoveredTotal);
    const normalizedAdvanceSearch = advanceSearch.trim().toLowerCase();
    const filteredAdvances = allAdvancesWithRecoveries.filter((advance) => {
      const empName = (store.employees.find((e) => e.id === advance.employeeId)?.name ?? advance.employeeName ?? "").toLowerCase();
      const note = (advance.note || "").toLowerCase();
      const date = fmt(advance.date).toLowerCase();
      const amountStr = String(advance.amount);
      return (
        !normalizedAdvanceSearch ||
        empName.includes(normalizedAdvanceSearch) ||
        note.includes(normalizedAdvanceSearch) ||
        date.includes(normalizedAdvanceSearch) ||
        amountStr.includes(normalizedAdvanceSearch)
      );
    });

    return recordViewShell(
      <>
        <PageHead
          title="Employee advances"
          detail="Track issued advances and automatic salary recovery"
          action="Add advance"
          onAction={() => {
            setEditingAdvanceId(null);
            setDialog("advance");
          }}
        />
        <section className="op-metrics">
          <Metric label="Total Advances Given" value={money(advanceTotal)} detail={`${store.advances.length} advance records`} icon={Banknote} />
          <Metric label="Salary Deducted" value={money(recoveredTotal)} detail="Deducted from attendance earnings" icon={Check} />
          <Metric label="Advance Remaining" value={money(advanceBalance)} detail="Carried forward balance" icon={WalletCards} />
        </section>

        <div className="op-toolbar" style={{ marginBottom: 14 }}>
          <label className="op-search" style={{ minWidth: 260, maxWidth: 420 }}>
            <Search size={16} />
            <input
              placeholder="Search advances by employee, reason, date..."
              value={advanceSearch}
              onChange={(e) => setAdvanceSearch(e.target.value)}
            />
          </label>
        </div>

        {filteredAdvances.length ? (
          <Table headers={["Date", "Employee", "Reason", "Advance", "Recovered", "Balance", ""]}>
            {[...filteredAdvances]
              .sort((left, right) => right.date.localeCompare(left.date))
              .map((advance) => {
                const emp = store.employees.find((employee) => employee.id === advance.employeeId);
                const empName = emp?.name ?? advance.employeeName ?? "Unassigned employee";
                return (
                  <Row key={advance.id}>
                    <span>{fmt(advance.date)}</span>
                    <div>
                      {advance.employeeId ? (
                        <button
                          type="button"
                          className="op-name-button"
                          onClick={() => setAdvanceHistoryEmployeeId(advance.employeeId)}
                          title={`Click to view advance history for ${empName}`}
                        >
                          {empName}
                        </button>
                      ) : (
                        <b>{empName}</b>
                      )}
                    </div>
                    <span>{advance.note || "Employee advance"}</span>
                    <strong>{money(advance.amount)}</strong>
                    <span style={{ color: advance.recovered > 0 ? "#15803d" : "inherit" }}>
                      {money(advance.recovered)}
                    </span>
                    <strong style={{ color: advance.amount - advance.recovered > 0 ? "#b45309" : "#15803d" }}>
                      {money(Math.max(0, advance.amount - advance.recovered))}
                    </strong>
                    <Actions
                      edit={() => {
                        setEditingAdvanceId(advance.id);
                        setDialog("advance");
                      }}
                      remove={() => {
                        if (!window.confirm("Delete this employee advance?")) return;
                        setStore((current) => ({
                          ...current,
                          advances: current.advances.filter((item) => item.id !== advance.id),
                        }));
                      }}
                    />
                  </Row>
                );
              })}
          </Table>
        ) : (
          <div className="op-empty-state">
            <Banknote />
            <h2>{normalizedAdvanceSearch ? "No matching advances found" : "No employee advances"}</h2>
            <p>
              {normalizedAdvanceSearch
                ? "Try searching for another employee name or keyword."
                : "Add an advance to track its balance and recover it through salary."}
            </p>
          </div>
        )}
      </>
    );
  }
  if (String(view) === "vehicles") {
    if (!storageReady) {
      return recordViewShell(
        <div className="op-empty-state">
          <CalendarDays />
          <h2>Loading attendance data</h2>
          <p>Waiting for the latest saved attendance records.</p>
        </div>,
      );
    }
    return recordViewShell(<CampaignAttendanceView store={store} setStore={setStore} notify={notify}/>);
  }
  if (view === "vehicleAttendance") return recordViewShell(<>
    <PageHead title="Vehicle attendance" detail="Mark vehicle attendance separately for the selected date"/>
    <div className="op-attendance-layout">
      <AttendanceCalendar key={`vehicle-only-${vehicleAttendanceDate.slice(0, 7)}`} selected={vehicleAttendanceDate} attendance={store.vehicleAttendance} employeeIds={attendanceVehicleIds} onSelect={selectVehicleAttendanceDate}/>
      <section className="op-attendance-sheet">
        <div className="op-toolbar">
          <label className="op-field"><span>Attendance date</span><input type="date" value={vehicleAttendanceDate} onChange={(event) => selectVehicleAttendanceDate(event.target.value)}/></label>
          <Button secondary onClick={() => { setVehicleAttendanceDraft((current) => ({ ...current, ...Object.fromEntries(attendanceVehicles.map((vehicle) => [vehicle.id, true])) })); setVehicleAttendanceDirty(true); }}>Mark all present</Button>
          <span className="op-attendance-save-top"><Button onClick={saveVehicleAttendance}><Check size={17}/>Save attendance</Button></span>
        </div>
        {vehicleAttendanceDirty && <p className="op-unsaved">Unsaved changes</p>}
        {attendanceVehicles.length ? <Table headers={["Vehicle", "Campaign on this date", "Present", "Absent"]}>{attendanceVehicles.map((vehicle) => { const campaign = campaignForVehicleOnDate(vehicle.id, vehicleAttendanceDate), present = vehicleAttendanceDraft[vehicle.id]; return <Row key={vehicle.id}><b>{vehicle.number}<small>{vehicle.type}</small></b><span>{campaign?.booking.client.firmName ?? "No campaign"}{campaign && <small>{fmt(campaign.period.startDate)} to {fmt(campaign.period.endDate)}</small>}</span><button className={`op-attendance ${present ? "active" : ""}`} onClick={() => { setVehicleAttendanceDraft((current) => ({ ...current, [vehicle.id]: true })); setVehicleAttendanceDirty(true); }}><Check/>Present</button><button className={`op-attendance ${present === false ? "absent" : ""}`} onClick={() => { setVehicleAttendanceDraft((current) => ({ ...current, [vehicle.id]: false })); setVehicleAttendanceDirty(true); }}><X/>Absent</button></Row>; })}</Table> : <div className="op-empty-state"><Truck/><h2>No active vehicles</h2><p>Add a vehicle before recording vehicle attendance.</p></div>}
        <div className="op-attendance-save-bottom"><Button onClick={saveVehicleAttendance}><Check size={17}/>Save attendance</Button></div>
      </section>
    </div>
  </>);


  const updateBill = (updated: Bill) => {
    setStore((current) => ({
      ...current,
      bills: current.bills.map((b) => (b.id === updated.id ? updated : b)),
    }));
    if (receipt?.id === updated.id) setReceipt(updated);
    if (invoice?.id === updated.id) setInvoice(updated);
  };

  const finalDialogContent = <>
    {dialog && <EntryForm dialog={dialog} store={store} employeeId={editingEmployeeId} clientId={editingClientId} vehicleId={editingVehicleId} advanceId={editingAdvanceId} close={() => { setDialog(null); setEditingEmployeeId(null); setEditingClientId(null); setEditingVehicleId(null); setEditingAdvanceId(null); }} commit={(updated, message) => { setEditingEmployeeId(null); setEditingClientId(null); setEditingVehicleId(null); setEditingAdvanceId(null); commit(updated, message); }}/>} {campaignFormOpen && <CampaignBookingForm mode={campaignFormMode} store={store} booking={editingCampaign} close={() => { setCampaignFormOpen(false); setEditingCampaign(null); }} save={(booking) => { setStore((current) => { const hasExistingBooking = current.campaignBookings.some((item) => item.id === booking.id); const campaignBookings = hasExistingBooking ? current.campaignBookings.map((item) => item.id === booking.id ? booking : item) : [...current.campaignBookings, booking]; return { ...current, campaignBookings }; }); setCampaignFormOpen(false); setEditingCampaign(null); notify(campaignFormMode === "edit" ? "Campaign booking saved" : `${campaignFormMode === "renew" ? "Renewed" : "Extended"} campaign created`); }}/>} {paymentBill && <BillPaymentModal bill={paymentBill} close={() => setPaymentBill(null)} save={(date, receivedAmount, mode, reference, note, lossOptions, tdsOptions, subject) => { setStore((current) => ({ ...current, bills: current.bills.map((bill) => { if (bill.id !== paymentBill.id) return bill; const payments = receivedAmount > 0 ? [...(bill.payments ?? []), { id: nextId(bill.payments ?? []), date, amount: receivedAmount, mode, reference, note, ...(subject ? { subject } : {}) }] : (bill.payments ?? []); const totalPaid = bill.advanceReceived + payments.reduce((sum, p) => sum + p.amount, 0); const lossAmount = lossOptions ? lossOptions.lossAmount : (bill.lossAmount ?? 0); const lossReason = lossOptions ? lossOptions.lossReason : bill.lossReason; const lossDate = lossOptions ? date : bill.lossDate; const tdsAmount = tdsOptions ? (bill.tdsAmount ?? 0) + tdsOptions.tdsAmount : (bill.tdsAmount ?? 0); const tdsNote = tdsOptions ? (tdsOptions.tdsNote || bill.tdsNote) : bill.tdsNote; const tdsDate = tdsOptions ? date : bill.tdsDate; const netBillTotal = bill.total + (bill.previousBalance ?? 0); const remaining = Math.max(0, netBillTotal - totalPaid - lossAmount - tdsAmount); return { ...bill, payments, lossAmount, lossReason, lossDate, tdsAmount: tdsAmount > 0 ? tdsAmount : undefined, tdsNote: tdsAmount > 0 ? tdsNote : undefined, tdsDate: tdsAmount > 0 ? tdsDate : undefined, status: remaining === 0 ? "Paid" : "Pending" }; }) })); setPaymentBill(null); notify(receivedAmount > 0 ? (tdsOptions?.tdsAmount ? `${mode} installment & TDS recorded` : lossOptions?.lossAmount ? `${mode} installment & loss recorded` : `${mode} installment recorded`) : tdsOptions?.tdsAmount ? "TDS deduction recorded" : "Client loss / bad debt recorded"); }}/>} {lossBill && <RecordLossModal bill={lossBill} close={() => setLossBill(null)} save={(lossAmount, lossReason, lossDate) => { setStore((current) => ({ ...current, bills: current.bills.map((b) => { if (b.id !== lossBill.id) return b; let newPayments = [...(b.payments ?? [])]; let newAdvance = b.advanceReceived; const rawPaid = newAdvance + newPayments.reduce((sum, p) => sum + p.amount, 0); const existingTds = b.tdsAmount ?? 0; const netBillTotal = b.total + (b.previousBalance ?? 0); let excess = Math.max(0, (rawPaid + lossAmount + existingTds) - netBillTotal); if (excess > 0 && newPayments.length > 0) { for (let i = newPayments.length - 1; i >= 0 && excess > 0; i--) { const deduction = Math.min(newPayments[i].amount, excess); newPayments[i] = { ...newPayments[i], amount: newPayments[i].amount - deduction }; excess -= deduction; } newPayments = newPayments.filter((p) => p.amount > 0); } if (excess > 0 && newAdvance > 0) { newAdvance = Math.max(0, newAdvance - excess); } const paid = newAdvance + newPayments.reduce((sum, p) => sum + p.amount, 0); return { ...b, advanceReceived: newAdvance, payments: newPayments, lossAmount: lossAmount > 0 ? lossAmount : undefined, lossReason: lossAmount > 0 ? lossReason : undefined, lossDate: lossAmount > 0 ? lossDate : undefined, status: (paid + lossAmount + existingTds) >= netBillTotal ? "Paid" : "Pending" }; }) })); setLossBill(null); notify(lossAmount > 0 ? "Credit note recorded" : "Credit note updated"); }}/>} {consolidateOpen && <ConsolidateBillsModal store={store} close={() => setConsolidateOpen(false)} preview={(bills) => {     setConsolidateOpen(false); setConsolidatedBills(bills); }}/>} {invoice && <Invoice bill={invoice} store={store} close={() => setInvoice(null)} edit={() => { setEditingBill(invoice); setBillingClientId(invoice.clientId); setInvoice(null); setComposeBill(true); }} remove={() => removeBill(invoice.id)} recordLoss={setLossBill} generateReceipt={() => { setReceipt(invoice); setInvoice(null); }}/>} {receipt && <BillReceipt bill={receipt} store={store} close={() => setReceipt(null)} onUpdateBill={updateBill}/>} {consolidatedBills.length > 0 && <ConsolidatedInvoice bills={consolidatedBills.map((selected) => store.bills.find((bill) => bill.id === selected.id) ?? selected)} store={store} close={() => setConsolidatedBills([])}/>} {receiptFormOpen && <ClientReceiptFormModal store={store} receipt={editingReceipt} initialClientId={receiptFormClientId} close={() => { setReceiptFormOpen(false); setEditingReceipt(null); setReceiptFormClientId(null); }} save={saveReceipt} remove={removeReceipt}/>} {viewingReceipt && <ClientReceiptViewModal receipt={viewingReceipt} store={store} close={() => setViewingReceipt(null)} edit={() => { const target = viewingReceipt; setViewingReceipt(null); openEditReceipt(target); }} remove={removeReceipt}/>} {toast && <div className="op-toast"><Check/>{toast}</div>}
  </>;
  return <OperationsShell menu={menu} setMenu={setMenu} openNavSections={openNavSections} setOpenNavSections={setOpenNavSections} view={view} go={go} pendingPayrollCount={pendingPayrollCount} dialogContent={finalDialogContent}>
    {view === "overview" && <OverviewView store={store} totalBusiness={totalBusiness} outstanding={outstanding} totalExpenses={totalExpenses} activeEmployees={activeEmployees} currentWeek={currentWeek} activeCampaigns={activeCampaigns}/>}
    {view === "attendance" && <AttendanceView store={store} attendanceDate={attendanceDate} attendanceDirty={attendanceDirty} attendanceRows={attendanceRows} allEmployees={store.employees} activeEmployeeIds={activeEmployeeIds} selectAttendanceDate={selectAttendanceDate} markAllPresent={markAllEmployeesPresent} markAllAbsent={markAllEmployeesAbsent} setEmployeeAttendance={setEmployeeAttendance} saveAttendance={saveAttendance} attendanceReportFrom={attendanceReportFrom} attendanceReportTo={attendanceReportTo} setAttendanceReportFrom={setAttendanceReportFrom} setAttendanceReportTo={setAttendanceReportTo}/>}
    {view === "employees" && <EmployeesView store={store} search={search} employeeRows={employeeRows} employeeRateHistory={employeeRateHistory} setSearch={setSearch} addEmployee={() => { setEditingEmployeeId(null); setDialog("employee"); }} addRate={() => setDialog("rate")} openEmployeeRecord={setEmployeeRecordId} editEmployee={(employeeId) => { setEditingEmployeeId(employeeId); setDialog("employee"); }} removeEmployee={(employeeId) => remove("employees", employeeId)}/>}
    {view === "vehicles" && <><PageHead title="Vehicles" detail="Vehicle attendance is independent and drives campaign billing" action="Add vehicle" onAction={() => { setEditingVehicleId(null); setDialog("vehicle"); }}/><Table headers={["Vehicle", "Type", "Current campaign", "Today", "Vehicle status", ""]}>{store.vehicles.map((vehicle) => { const campaign = campaignForVehicleOnDate(vehicle.id, isoToday()); return <Row key={vehicle.id}><b>{vehicle.number}</b><span>{vehicle.type}</span><span>{campaign?.booking.client.firmName ?? "No campaign"}{campaign && <small>{fmt(campaign.period.startDate)} to {fmt(campaign.period.endDate)}</small>}</span><Status>{store.vehicleAttendance[isoToday()]?.[vehicle.id] === true ? "Present" : store.vehicleAttendance[isoToday()]?.[vehicle.id] === false ? "Absent" : "Not marked"}</Status><Status>{vehicle.status}</Status><Actions edit={() => { setEditingVehicleId(vehicle.id); setDialog("vehicle"); }} remove={() => remove("vehicles", vehicle.id)}/></Row>; })}</Table><h2 className="op-list-title">Vehicle attendance</h2><div className="op-attendance-layout"><AttendanceCalendar key={`vehicle-${vehicleAttendanceDate.slice(0, 7)}`} selected={vehicleAttendanceDate} attendance={store.vehicleAttendance} employeeIds={attendanceVehicleIds} onSelect={selectVehicleAttendanceDate}/><section className="op-attendance-sheet"><div className="op-toolbar"><label className="op-field"><span>Attendance date</span><input type="date" value={vehicleAttendanceDate} onChange={(event) => selectVehicleAttendanceDate(event.target.value)}/></label><Button secondary onClick={() => { setVehicleAttendanceDraft((current) => ({ ...current, ...Object.fromEntries(attendanceVehicles.map((vehicle) => [vehicle.id, true])) })); setVehicleAttendanceDirty(true); }}>Mark all present</Button><span className="op-attendance-save-top"><Button onClick={saveVehicleAttendance}><Check size={17}/>Save vehicle attendance</Button></span></div>{vehicleAttendanceDirty && <p className="op-unsaved">Unsaved changes</p>}<Table headers={["Vehicle", "Campaign on this date", "Present", "Absent"]}>{attendanceVehicles.map((vehicle) => { const campaign = campaignForVehicleOnDate(vehicle.id, vehicleAttendanceDate), present = vehicleAttendanceDraft[vehicle.id]; return <Row key={vehicle.id}><b>{vehicle.number}<small>{vehicle.type}</small></b><span>{campaign?.booking.client.firmName ?? "No campaign"}{campaign && <small>{money(campaign.period.dailyRate)}/present day</small>}</span><button className={`op-attendance ${present ? "active" : ""}`} onClick={() => { setVehicleAttendanceDraft((current) => ({ ...current, [vehicle.id]: true })); setVehicleAttendanceDirty(true); }}><Check/>Present</button><button className={`op-attendance ${present === false ? "absent" : ""}`} onClick={() => { setVehicleAttendanceDraft((current) => ({ ...current, [vehicle.id]: false })); setVehicleAttendanceDirty(true); }}><X/>Absent</button></Row>; })}</Table><div className="op-attendance-save-bottom"><Button onClick={saveVehicleAttendance}><Check size={17}/>Save vehicle attendance</Button></div></section></div></>}
    {view === "clients" && <ClientsView store={store} clientCampaignFilter={clientCampaignFilter} clientCategoryFilter={clientCategoryFilter} clientSearch={clientSearch} normalizedClientSearch={normalizedClientSearch} matchingClients={matchingClients} visibleClients={visibleClients} ledgerClientId={ledgerClientId} setClientCampaignFilter={setClientCampaignFilter} setClientCategoryFilter={setClientCategoryFilter} setClientSearch={setClientSearch} addClient={() => { setEditingClientId(null); setDialog("client"); }} openLedger={setLedgerClientId} closeLedger={() => setLedgerClientId(null)} viewBill={(bill) => { setLedgerClientId(null); setInvoice(bill); }} createBill={(clientId) => { setBillingClientId(clientId); setEditingBill(null); setComposeBill(true); }} createReceipt={openCreateReceipt} viewReceipt={setViewingReceipt} editReceipt={openEditReceipt} removeReceipt={removeReceipt} editClient={(clientId) => { setEditingClientId(clientId); setDialog("client"); }} removeClient={(clientId) => remove("clients", clientId)} updateBill={updateBill}/>}
    {view === "quotations" && <QuotationsView store={store} setStore={setStore} notify={notify} />}
    {view === "ledgers" && <ClientLedgersView store={store} ledgerSearch={ledgerSearch} normalizedLedgerSearch={normalizedLedgerSearch} ledgerClients={ledgerClients} visibleLedgerClients={visibleLedgerClients} ledgerClientId={ledgerClientId} setLedgerSearch={setLedgerSearch} openLedger={setLedgerClientId} closeLedger={() => setLedgerClientId(null)} viewBill={(bill) => { setLedgerClientId(null); setInvoice(bill); }} createReceipt={openCreateReceipt} viewReceipt={setViewingReceipt} editReceipt={openEditReceipt} removeReceipt={removeReceipt} updateBill={updateBill}/>}
    {view === "campaigns" && <CampaignsView store={store} campaignSearch={campaignSearch} normalizedCampaignSearch={normalizedCampaignSearch} filteredCampaignBookings={filteredCampaignBookings} setCampaignSearch={setCampaignSearch} newBooking={() => { setEditingCampaign(null); setCampaignFormMode("edit"); setCampaignFormOpen(true); }} editBooking={(booking) => { setEditingCampaign(booking); setCampaignFormMode("edit"); setCampaignFormOpen(true); }} renewBooking={(booking) => { const currentEnd = bookingEnd(booking); const endYear = Number(currentEnd.slice(0, 4)); const endMonth = Number(currentEnd.slice(5, 7)); const nextMonthDate = new Date(Date.UTC(endYear, endMonth, 1)); const nextStartDate = nextMonthDate.toISOString().slice(0, 10); const nextEndDay = new Date(Date.UTC(nextMonthDate.getUTCFullYear(), nextMonthDate.getUTCMonth() + 1, 0)).getUTCDate(); const nextEndDate = `${nextMonthDate.getUTCFullYear()}-${String(nextMonthDate.getUTCMonth() + 1).padStart(2, "0")}-${String(nextEndDay).padStart(2, "0")}`; const renewed = { ...booking, id: nextId(store.campaignBookings), month: nextStartDate.slice(0, 7), generatedBillId: undefined, startDate: nextStartDate, endDate: nextEndDate, stoppedAt: undefined, vehiclePeriods: booking.vehiclePeriods.map((period) => ({ ...period, startDate: nextStartDate, endDate: nextEndDate, vehicleIds: [] })) }; setEditingCampaign(renewed); setCampaignFormMode("renew"); setCampaignFormOpen(true); }} extendBooking={(booking) => { const duration = inclusiveDays(booking.startDate, bookingEnd(booking)); const nextStartDate = addDays(bookingEnd(booking), 1); const nextEndDate = addDays(nextStartDate, duration - 1); const extended = { ...booking, id: nextId(store.campaignBookings), month: nextStartDate.slice(0, 7), generatedBillId: undefined, startDate: nextStartDate, endDate: nextEndDate, stoppedAt: undefined, vehiclePeriods: booking.vehiclePeriods.map((period) => ({ ...period, startDate: nextStartDate, endDate: nextEndDate, vehicleIds: [] })) }; setEditingCampaign(extended); setCampaignFormMode("extend"); setCampaignFormOpen(true); }} deleteBooking={(booking) => { if (!window.confirm("Delete this campaign and its attendance link?")) return; setStore((current) => ({ ...current, campaignBookings: current.campaignBookings.filter((item) => item.clientId !== booking.clientId && item.client.firmName.trim().toLowerCase() !== booking.client.firmName.trim().toLowerCase() && item.id !== booking.id) })); notify("Campaign deleted"); }} stopBooking={(booking) => { if (!window.confirm("Stop this campaign immediately?")) return; setStore((current) => ({ ...current, campaignBookings: current.campaignBookings.map((item) => (item.clientId === booking.clientId || item.client.firmName.trim().toLowerCase() === booking.client.firmName.trim().toLowerCase() || item.id === booking.id) ? { ...item, stoppedAt: isoToday() } : item) })); notify("Campaign stopped"); }} generateBill={generateCampaignBill} viewBill={(bill) => setInvoice(bill)} generateReceipt={openCreateReceipt} viewReceipt={setViewingReceipt}/>}
    {view === "payroll" && (
      <PayrollView
        store={store}
        payrollWeek={payrollWeek}
        payrollPeriodEnd={payrollPeriodEnd}
        payrollPayoutDate={payrollPayoutDate}
        payrollRows={payrollRows}
        payrollGrossTotal={payrollGrossTotal}
        payrollAdvanceRecoveryTotal={payrollAdvanceRecoveryTotal}
        payrollRemainingAdvanceTotal={payrollRemainingAdvanceTotal}
        payrollNetTotal={payrollNetTotal}
        setPayrollWeek={selectPayrollWeek}
        setPayrollPeriodEnd={setPayrollPeriodEnd}
        setPayrollRange={setPayrollRange}
        exportPayroll={exportPayroll}
        openEmployeeRecord={setEmployeeRecordId}
        addEmployeeAdvance={(empId) => {
          setEditingEmployeeId(empId ?? null);
          setDialog("advance");
        }}
      />
    )} 
    {view === "billing" && <BillingView store={store} billingSearch={billingSearch} filteredBills={filteredBills} totalBusiness={totalBusiness} outstanding={outstanding} setBillingSearch={setBillingSearch} generateBill={() => { setEditingBill(null); setComposeBill(true); }} generateReceipt={openCreateReceipt} viewReceipt={setViewingReceipt} editReceipt={openEditReceipt} removeReceipt={removeReceipt} openCompanyDetails={() => setDialog("company")} combineClientBills={() => setConsolidateOpen(true)} editBill={(bill) => { setEditingBill(bill); setBillingClientId(bill.clientId); setComposeBill(true); }} recordPayment={setPaymentBill} recordLoss={setLossBill} viewBill={setInvoice} removeBill={removeBill}/>}
    {view === "expenses" && <ExpensesView
      store={store}
      totalSupplierPaid={totalSupplierPaid}
      totalSupplierBalance={totalSupplierBalance}
      totalExpenseProfit={totalExpenseProfit}
      addBusinessExpense={() => { setEditingClientId(null); setDialog("businessExpense"); }}
      addEmployeeExpense={() => setDialog("employeeExpense")}
      addEmployeeAdvance={() => setDialog("advance")}
      editBusinessExpense={(expenseId) => { setEditingClientId(expenseId); setDialog("businessExpense"); }}
      removeBusinessExpense={(expenseId) => remove("businessExpenses", expenseId)}
      savePayment={(expenseId, date, paidAmount, reference, note) => {
        setStore((current) => ({
          ...current,
          businessExpenses: current.businessExpenses.map((expense) => expense.id === expenseId ? { ...expense, payments: [...(expense.payments ?? []), { id: nextId(expense.payments ?? []), date, amount: paidAmount, reference, note }] } : expense),
        }));
        notify("Supplier installment recorded");
      }}
    />}
    {(view === "reports" || view === "employeeReports" || view === "clientReports" || view === "maintenanceReports") && (
      <ReportsView
        store={store}
        initialTab={view === "employeeReports" ? "employees" : view === "clientReports" ? "clients" : view === "maintenanceReports" ? "maintenance" : "business"}
        onTabChange={(tab) => {
          if (tab === "employees") { setView("employeeReports"); router.push(`/${VIEW_TO_SLUG["employeeReports"]}`); }
          else if (tab === "clients") { setView("clientReports"); router.push(`/${VIEW_TO_SLUG["clientReports"]}`); }
          else if (tab === "maintenance") { setView("maintenanceReports"); router.push(`/${VIEW_TO_SLUG["maintenanceReports"]}`); }
          else { setView("reports"); router.push(`/${VIEW_TO_SLUG["reports"]}`); }
        }}
        reportPeriod={reportPeriod}
        setReportPeriod={setReportPeriod}
        reportMonth={reportMonth}
        setReportMonth={setReportMonth}
        reportQuarter={reportQuarter}
        setReportQuarter={setReportQuarter}
        reportQuarterYear={reportQuarterYear}
        setReportQuarterYear={setReportQuarterYear}
        reportYear={reportYear}
        setReportYear={setReportYear}
        reportFrom={reportFrom}
        setReportFrom={setReportFrom}
        reportTo={reportTo}
        setReportTo={setReportTo}
        reportStart={reportStart}
        reportEnd={reportEnd}
        reportProfitCategory={reportProfitCategory}
        reportCategorySupplierCost={reportCategorySupplierCost}
        reportCategoryClientBilling={reportCategoryClientBilling}
        reportCategoryProfit={reportCategoryProfit}
        reportCategoryRecordCount={reportCategoryExpenses.length}
        reportProfitBreakdown={reportProfitBreakdown}
        setReportProfitCategory={setReportProfitCategory}
        reportTrend={reportTrend}
        reportClientChart={reportClientChart}
        reportRevenue={reportRevenue}
        reportOutstanding={reportOutstanding}
        reportBills={reportBills}
        reportTotalExpenses={reportTotalExpenses}
        reportExpenses={reportExpenses}
        reportEmployeeExpenses={reportEmployeeExpenses}
        reportPayroll={reportPayroll}
        outstanding={outstanding}
        recordLoss={setLossBill}
      />
    )}
  </OperationsShell>;
}