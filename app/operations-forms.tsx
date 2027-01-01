"use client";

import { Check, Plus, Printer, Trash2 } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import {
  addDays,
  BusinessExpense,
  BusinessExpenseCategory,
  ClientCategory,
  EmployeeExpenseCategory,
  ExpenseCalcMode,
  ExpenseTreatment,
  FleetStore,
  getEmployeeCurrentStatus,
  PaymentMode,
  rateOnDate,
} from "./fleet-domain";
import {
  Button,
  FormField,
  FormSelect,
  MaintenancePaymentReceiptModal,
  Modal,
} from "./operations-components";
import {
  amount,
  clientCategories,
  fmt,
  input,
  isoToday,
  maintenanceWorkCategories,
  money,
  nextId,
} from "./operations-utils";

export type Dialog =
  | "employee"
  | "rate"
  | "vehicle"
  | "client"
  | "employeeExpense"
  | "advance"
  | "businessExpense"
  | "company"
  | null;

export function EntryForm({
  dialog,
  store,
  employeeId,
  clientId,
  vehicleId,
  advanceId,
  close,
  commit,
}: {
  dialog: Exclude<Dialog, null>;
  store: FleetStore;
  employeeId?: number | null;
  clientId?: number | null;
  vehicleId?: number | null;
  advanceId?: number | null;
  close: () => void;
  commit: (store: FleetStore, message: string) => void;
}) {
  const editingAdvance =
    dialog === "advance"
      ? store.advances.find((item) => item.id === advanceId)
      : undefined;
  const editingBusinessExpense =
    dialog === "businessExpense"
      ? store.businessExpenses.find((item) => item.id === clientId)
      : undefined;
  const [expenseClientId, setExpenseClientId] = useState(
    editingBusinessExpense?.clientId ?? 0,
  );
  const [expenseClientQuery, setExpenseClientQuery] = useState(
    editingBusinessExpense?.clientName ?? "",
  );
  const normalizedExpenseClientQuery = expenseClientQuery.trim().toLowerCase();
  const expenseClientMatches = normalizedExpenseClientQuery
    ? store.clients
        .filter((client) =>
          `${client.firmName} ${client.ownerName} ${client.mobile} ${client.alternatePhone ?? ""}`
            .toLowerCase()
            .includes(normalizedExpenseClientQuery),
        )
        .slice(0, 100)
    : [];
  const expenseClientLabel = (client: (typeof store.clients)[number]) =>
    `${client.firmName}${client.mobile ? ` · ${client.mobile}` : ""}`;
  const [expenseQuantity, setExpenseQuantity] = useState(
    editingBusinessExpense?.quantity ?? 0,
  );
  const [expenseSupplierRate, setExpenseSupplierRate] = useState(
    editingBusinessExpense?.supplierRate ??
      (editingBusinessExpense?.quantity
        ? editingBusinessExpense.amount / editingBusinessExpense.quantity
        : editingBusinessExpense?.amount) ??
      0,
  );
  const [expenseDiscount, setExpenseDiscount] = useState(
    editingBusinessExpense?.discount ?? 0,
  );
  const [expenseSupplierBill, setExpenseSupplierBill] = useState(0);
  const [expensePaid, setExpensePaid] = useState(
    editingBusinessExpense?.paidAmount ?? editingBusinessExpense?.amount ?? 0,
  );
  const [expenseClientBill, setExpenseClientBill] = useState(
    editingBusinessExpense?.clientBillingAmount ?? 0,
  );
  const calculatedGrossSupplierBill =
    expenseQuantity > 0
      ? expenseQuantity * expenseSupplierRate
      : expenseSupplierRate;
  const calculatedSupplierBill =
    expenseSupplierBill || Math.max(0, calculatedGrossSupplierBill - expenseDiscount);
  const calculatedSupplierBalance = Math.max(
    0,
    calculatedSupplierBill - expensePaid,
  );
  const calculatedProfit = expenseClientBill - calculatedSupplierBill;
  const editingEmployee =
    dialog === "employee"
      ? store.employees.find((item) => item.id === employeeId)
      : undefined;
  const [employeeStatus, setEmployeeStatus] = useState<"Active" | "Inactive">(
    editingEmployee ? getEmployeeCurrentStatus(editingEmployee) : "Active"
  );
  const [statusDate, setStatusDate] = useState<string>("");
  useEffect(() => {
    if (editingEmployee) {
      const currentStatus = getEmployeeCurrentStatus(editingEmployee);
      setEmployeeStatus(currentStatus);
      if (currentStatus === "Active") {
        setStatusDate(editingEmployee.activeFrom ?? "");
      } else {
        setStatusDate(editingEmployee.inactiveFrom ?? "");
      }
    } else {
      setEmployeeStatus("Active");
      setStatusDate("");
    }
  }, [editingEmployee, dialog]);
  const currentEmployeeRate = editingEmployee
    ? rateOnDate(store.employeeRates, editingEmployee.id, isoToday())
    : undefined;
  const editingClient =
    dialog === "client"
      ? store.clients.find((item) => item.id === clientId)
      : undefined;
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [clientFirmName, setClientFirmName] = useState(editingClient?.firmName ?? "");
  const [clientOwnerName, setClientOwnerName] = useState(editingClient?.ownerName ?? "");
  const [clientAddress, setClientAddress] = useState(editingClient?.address ?? "");
  const [clientMobile, setClientMobile] = useState(editingClient?.mobile ?? "");
  const [clientAlternatePhone, setClientAlternatePhone] = useState(editingClient?.alternatePhone ?? "");
  const [clientDateOfBirth, setClientDateOfBirth] = useState(editingClient?.dateOfBirth ?? "");
  const [clientEmail, setClientEmail] = useState(editingClient?.email ?? "");
  const [clientCategoriesState, setClientCategoriesState] = useState<ClientCategory[]>(editingClient?.categories ?? []);

  useEffect(() => {
    if (editingClient) {
      setSelectedClientId(editingClient.id);
      setClientFirmName(editingClient.firmName);
      setClientOwnerName(editingClient.ownerName || "");
      setClientAddress(editingClient.address || "");
      setClientMobile(editingClient.mobile || "");
      setClientAlternatePhone(editingClient.alternatePhone || "");
      setClientDateOfBirth(editingClient.dateOfBirth || "");
      setClientEmail(editingClient.email || "");
      setClientCategoriesState(editingClient.categories || []);
    } else {
      setSelectedClientId(null);
      setClientSearchQuery("");
      setClientFirmName("");
      setClientOwnerName("");
      setClientAddress("");
      setClientMobile("");
      setClientAlternatePhone("");
      setClientDateOfBirth("");
      setClientEmail("");
      setClientCategoriesState([]);
    }
  }, [editingClient, dialog]);
  const editingVehicle =
    dialog === "vehicle"
      ? store.vehicles.find((item) => item.id === vehicleId)
      : undefined;
  const titles: Record<Exclude<Dialog, null>, string> = {
    employee: editingEmployee ? "Edit employee and daily rate" : "Add employee",
    rate: "Add rate / transfer",
    vehicle: editingVehicle ? "Edit vehicle" : "Add vehicle",
    client: editingClient ? "Edit client profile" : "Add client",
    employeeExpense: "Record employee expense",
    advance: editingAdvance ? "Edit employee advance" : "Record employee advance",
    businessExpense: editingBusinessExpense
      ? "Edit business expense"
      : "Add business expense",
    company: "Company and bank details",
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    let updated = store;
    if (dialog === "employee") {
      const savedEmployeeId = editingEmployee?.id ?? nextId(store.employees);
      const effectiveFrom = input(data, "effectiveFrom");
      const location = input(data, "location");
      const dailyRate = amount(data, "dailyRate");
      const rateChanged =
        !editingEmployee ||
        currentEmployeeRate?.location !== location ||
        currentEmployeeRate.dailyRate !== dailyRate;
      const laterRate = store.employeeRates
        .filter(
          (rate) =>
            rate.employeeId === savedEmployeeId &&
            rate.effectiveFrom > effectiveFrom,
        )
        .sort((left, right) =>
          left.effectiveFrom.localeCompare(right.effectiveFrom),
        )[0];
      const ratesWithoutSameDate = store.employeeRates.filter(
        (rate) =>
          rate.employeeId !== savedEmployeeId ||
          rate.effectiveFrom !== effectiveFrom,
      );
      const employeeRates = rateChanged
        ? [
            ...ratesWithoutSameDate.map((rate) =>
              rate.employeeId === savedEmployeeId &&
              rate.effectiveFrom < effectiveFrom &&
              (!rate.effectiveTo || rate.effectiveTo >= effectiveFrom)
                ? { ...rate, effectiveTo: addDays(effectiveFrom, -1) }
                : rate,
            ),
            {
              id: nextId(store.employeeRates),
              employeeId: savedEmployeeId,
              location,
              dailyRate,
              effectiveFrom,
              ...(laterRate
                ? { effectiveTo: addDays(laterRate.effectiveFrom, -1) }
                : {}),
            },
          ]
        : store.employeeRates;
      const finalStatus = employeeStatus;
      const dateVal = statusDate.trim() || input(data, finalStatus === "Active" ? "activeFrom" : "inactiveFrom").trim();
      const activeFrom = finalStatus === "Active" ? (dateVal || undefined) : undefined;
      const inactiveFrom = finalStatus === "Inactive" ? (dateVal || undefined) : undefined;

      updated = {
        ...store,
        employees: editingEmployee
          ? store.employees.map((employee) =>
              employee.id === savedEmployeeId
                ? {
                    ...employee,
                    name: input(data, "name"),
                    status: finalStatus,
                    monthlySalary: amount(data, "monthlySalary"),
                    activeFrom,
                    inactiveFrom,
                  }
                : employee,
            )
          : [
              ...store.employees,
              {
                id: savedEmployeeId,
                name: input(data, "name"),
                status: finalStatus,
                monthlySalary: amount(data, "monthlySalary"),
                activeFrom,
                inactiveFrom,
              },
            ],
        employeeRates,
      };
    }
    if (dialog === "rate") {
      const employeeId = amount(data, "employeeId"),
        effectiveFrom = input(data, "effectiveFrom"),
        previousDay = addDays(effectiveFrom, -1);
      updated = {
        ...store,
        employeeRates: [
          ...store.employeeRates.map((rate) =>
            rate.employeeId === employeeId &&
            !rate.effectiveTo &&
            rate.effectiveFrom < effectiveFrom
              ? { ...rate, effectiveTo: previousDay }
              : rate,
          ),
          {
            id: nextId(store.employeeRates),
            employeeId,
            location: input(data, "location"),
            dailyRate: amount(data, "dailyRate"),
            effectiveFrom,
          },
        ],
      };
    }
    if (dialog === "vehicle") {
      const vehicle = {
        number: input(data, "number").toUpperCase(),
        type: input(data, "vehicleType") as "E-rickshaw" | "Rickshaw",
        status: (editingVehicle ? input(data, "vehicleStatus") : "Running") as
          | "Running"
          | "Maintenance"
          | "Inactive",
      };
      updated = {
        ...store,
        vehicles: editingVehicle
          ? store.vehicles.map((item) =>
              item.id === editingVehicle.id ? { ...item, ...vehicle } : item,
            )
          : [...store.vehicles, { id: nextId(store.vehicles), ...vehicle }],
      };
    }
    if (dialog === "client") {
      const activeClientId = editingClient?.id ?? selectedClientId;
      const profile = {
        firmName: clientFirmName.trim() || input(data, "firmName"),
        ownerName: clientOwnerName.trim() || input(data, "ownerName"),
        address: clientAddress.trim() || input(data, "address"),
        mobile: clientMobile.trim() || input(data, "mobile"),
        alternatePhone: clientAlternatePhone.trim() || input(data, "alternatePhone"),
        dateOfBirth: clientDateOfBirth.trim() || input(data, "dateOfBirth"),
        email: clientEmail.trim() || input(data, "email"),
        categories: clientCategoriesState,
        status: (editingClient ? input(data, "status") : "Active") as
          | "Active"
          | "Inactive",
      };
      updated = {
        ...store,
        clients: activeClientId
          ? store.clients.map((client) =>
              client.id === activeClientId
                ? { ...client, ...profile }
                : client,
            )
          : [...store.clients, { id: nextId(store.clients), ...profile }],
      };
    }
    if (dialog === "employeeExpense") {
      const employeeId = amount(data, "employeeId");
      updated = {
        ...store,
        employeeExpenses: [
          ...store.employeeExpenses,
          {
            id: nextId(store.employeeExpenses),
            employeeId,
            employeeName:
              store.employees.find((employee) => employee.id === employeeId)
                ?.name ?? "Unassigned employee",
            date: input(data, "date"),
            category: input(data, "category") as EmployeeExpenseCategory,
            description: input(data, "description"),
            amount: amount(data, "amount"),
            treatment: input(data, "treatment") as ExpenseTreatment,
          },
        ],
      };
    }
    if (dialog === "advance") {
      const employeeId = amount(data, "employeeId");
      const advanceData = {
        employeeId,
        employeeName:
          store.employees.find((employee) => employee.id === employeeId)
            ?.name ?? "Unassigned employee",
        date: input(data, "date"),
        amount: amount(data, "amount"),
        recovered: editingAdvance ? editingAdvance.recovered : 0,
        note: input(data, "note"),
      };
      updated = {
        ...store,
        advances: editingAdvance
          ? store.advances.map((item) =>
              item.id === editingAdvance.id ? { ...item, ...advanceData } : item,
            )
          : [
              ...store.advances,
              {
                id: nextId(store.advances),
                ...advanceData,
              },
            ],
      };
    }
    if (dialog === "businessExpense") {
      const grossBillAmount =
        amount(data, "quantity") > 0
          ? amount(data, "quantity") * amount(data, "supplierRate")
          : amount(data, "supplierRate");
      const discountVal = amount(data, "discount");
      const supplierBillAmount =
        amount(data, "amount") || Math.max(0, grossBillAmount - discountVal);
      const selectedClient = store.clients.find(
        (client) => client.id === expenseClientId,
      );
      if (!selectedClient) return;
      const expense = {
        id: editingBusinessExpense?.id ?? nextId(store.businessExpenses),
        date: input(data, "date"),
        clientId: selectedClient.id,
        clientName: selectedClient.firmName,
        category: (input(data, "category") as BusinessExpenseCategory) || "Printing",
        description: input(data, "description").trim() || "Maintenance work",
        purpose: input(data, "purpose"),
        paidTo: input(data, "paidTo"),
        reference: input(data, "reference"),
        quantity: amount(data, "quantity"),
        unit: input(data, "unit"),
        supplierRate: amount(data, "supplierRate"),
        discount: discountVal,
        amount: supplierBillAmount,
        clientBillingAmount: amount(data, "clientBillingAmount"),
        paidAmount: Math.min(supplierBillAmount, amount(data, "paidAmount")),
        paidDate: input(data, "paidDate"),
        payments: editingBusinessExpense?.payments ?? [],
      };
      updated = {
        ...store,
        businessExpenses: editingBusinessExpense
          ? store.businessExpenses.map((item) =>
              item.id === expense.id ? expense : item,
            )
          : [...store.businessExpenses, expense],
      };
    }
    if (dialog === "company")
      updated = {
        ...store,
        company: {
          name: input(data, "companyName"),
          address: input(data, "address"),
          mobile: input(data, "mobile"),
          email: input(data, "email"),
          pan: input(data, "pan").toUpperCase(),
          bankName: input(data, "bankName"),
          accountName: input(data, "accountName"),
          accountNumber: input(data, "accountNumber"),
          ifsc: input(data, "ifsc").toUpperCase(),
          branch: input(data, "branch"),
        },
      };
    commit(updated, `${titles[dialog]} saved`);
  };
  const employeeOptions = store.employees.map((item) => ({
    value: item.id,
    label: item.name,
  }));
  return (
    <Modal title={titles[dialog]} close={close}>
      <form
        className={`op-form ${dialog === "businessExpense" ? "op-business-expense-form" : ""}`}
        onSubmit={submit}
      >
        {dialog === "employee" && (
          <>
            <div className="op-form-grid">
              <FormField
                label="Full name"
                name="name"
                defaultValue={editingEmployee?.name}
                required
              />
              <FormField
                label="Monthly salary (₹)"
                name="monthlySalary"
                type="number"
                defaultValue={editingEmployee?.monthlySalary ?? 0}
                required
              />
            </div>
            {editingEmployee && (
              <label className="op-field">
                <span>Status</span>
                <select
                  name="status"
                  value={employeeStatus}
                  onChange={(e) => {
                    const nextStatus = e.target.value as "Active" | "Inactive";
                    setEmployeeStatus(nextStatus);
                    setStatusDate(isoToday());
                  }}
                  required
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </label>
            )}
            <div className="op-form-grid">
              <FormField
                label={editingEmployee ? "Location" : "Starting location"}
                name="location"
                defaultValue={currentEmployeeRate?.location}
                required
              />
              <FormField
                label="Daily rate (₹ per day)"
                name="dailyRate"
                type="number"
                defaultValue={currentEmployeeRate?.dailyRate}
                required
              />
            </div>
            <div className="op-form-grid">
              <label className="op-field">
                <span>{employeeStatus === "Active" ? "Active from" : "Inactive from"}</span>
                <input
                  name={employeeStatus === "Active" ? "activeFrom" : "inactiveFrom"}
                  type="date"
                  value={statusDate}
                  onChange={(e) => setStatusDate(e.target.value)}
                />
              </label>
              <FormField
                label={editingEmployee ? "Rate effective from" : "Rate effective from"}
                name="effectiveFrom"
                type="date"
                defaultValue={editingEmployee ? (currentEmployeeRate?.effectiveFrom ?? isoToday()) : isoToday()}
                required
              />
            </div>
          </>
        )}
        {dialog === "rate" && (
          <>
            <FormSelect
              label="Employee"
              name="employeeId"
              options={employeeOptions}
              required
            />
            <div className="op-form-grid">
              <FormField label="New location" name="location" required />
              <FormField
                label="New daily rate"
                name="dailyRate"
                type="number"
                required
              />
            </div>
            <FormField
              label="Effective from exact date"
              name="effectiveFrom"
              type="date"
              defaultValue={isoToday()}
              required
            />
          </>
        )}
        {dialog === "vehicle" && (
          <>
            <div className="op-form-grid">
              <FormField
                label="Vehicle number"
                name="number"
                defaultValue={editingVehicle?.number}
                required
              />
              <FormSelect
                label="Vehicle type"
                name="vehicleType"
                defaultValue={editingVehicle?.type}
                options={[
                  { value: "E-rickshaw", label: "E-rickshaw" },
                  { value: "Rickshaw", label: "Rickshaw" },
                ]}
                required
              />
            </div>
            {editingVehicle && (
              <FormSelect
                label="Vehicle status"
                name="vehicleStatus"
                defaultValue={editingVehicle.status}
                options={[
                  { value: "Running", label: "Running" },
                  { value: "Maintenance", label: "Maintenance" },
                  { value: "Inactive", label: "Inactive" },
                ]}
                required
              />
            )}
          </>
        )}
        {dialog === "client" && (
          <>
            {!editingClient && (
              <div style={{ marginBottom: "14px", background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
                <span style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "6px", textTransform: "uppercase" }}>
                  Search and pick from existing contacts ({store.clients.length.toLocaleString("en-IN")} available)
                </span>
                <input
                  style={{ width: "100%", padding: "8px 10px", border: "1px solid #94a3b8", borderRadius: "6px", fontSize: "14px" }}
                  placeholder="Type name, phone, or firm to search contacts..."
                  value={clientSearchQuery}
                  onChange={(e) => setClientSearchQuery(e.target.value)}
                />
                {clientSearchQuery.trim() && (
                  <div style={{ maxHeight: "160px", overflowY: "auto", border: "1px solid #cbd5e1", borderRadius: "6px", background: "#ffffff", marginTop: "6px", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}>
                    {store.clients
                      .filter((c) =>
                        `${c.firmName} ${c.ownerName || ""} ${c.mobile || ""} ${c.alternatePhone || ""} ${c.address || ""}`
                          .toLowerCase()
                          .includes(clientSearchQuery.trim().toLowerCase())
                      )
                      .slice(0, 50)
                      .map((c) => (
                        <div
                          key={c.id}
                          style={{ padding: "8px 12px", cursor: "pointer", borderBottom: "1px solid #f1f5f9", fontSize: "13px" }}
                          onMouseDown={() => {
                            setSelectedClientId(c.id);
                            setClientFirmName(c.firmName);
                            setClientOwnerName(c.ownerName || "");
                            setClientAddress(c.address || "");
                            setClientMobile(c.mobile || "");
                            setClientAlternatePhone(c.alternatePhone || "");
                            setClientDateOfBirth(c.dateOfBirth || "");
                            setClientEmail(c.email || "");
                            setClientCategoriesState(c.categories || []);
                            setClientSearchQuery("");
                          }}
                        >
                          <b>{c.firmName}</b> {c.ownerName ? `· ${c.ownerName}` : ""} {c.mobile ? `· ${c.mobile}` : ""} {c.address ? `· ${c.address}` : ""}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
            <div className="op-form-grid">
              <label className="op-field">
                <span>Firm name</span>
                <input
                  name="firmName"
                  value={clientFirmName}
                  onChange={(e) => setClientFirmName(e.target.value)}
                  placeholder="Firm / Client Name"
                  required
                />
              </label>
              <label className="op-field">
                <span>Concerned person name</span>
                <input
                  name="ownerName"
                  value={clientOwnerName}
                  onChange={(e) => setClientOwnerName(e.target.value)}
                  placeholder="Contact person"
                />
              </label>
            </div>
            <label className="op-field">
              <span>Address</span>
              <input
                name="address"
                value={clientAddress}
                onChange={(e) => setClientAddress(e.target.value)}
                placeholder="Client address / Location"
              />
            </label>
            <div className="op-form-grid">
              <label className="op-field">
                <span>Mobile number</span>
                <input
                  name="mobile"
                  value={clientMobile}
                  onChange={(e) => setClientMobile(e.target.value)}
                  placeholder="+91..."
                />
              </label>
              <label className="op-field">
                <span>Alternate phone</span>
                <input
                  name="alternatePhone"
                  value={clientAlternatePhone}
                  onChange={(e) => setClientAlternatePhone(e.target.value)}
                  placeholder="Alternate contact number"
                />
              </label>
            </div>
            <label className="op-field">
              <span>Date of birth</span>
              <input
                name="dateOfBirth"
                type="date"
                value={clientDateOfBirth}
                onChange={(e) => setClientDateOfBirth(e.target.value)}
              />
            </label>
            <fieldset className="op-check-group">
              <legend>Client categories</legend>
              {clientCategories.map((category) => (
                <label key={category}>
                  <input
                    type="checkbox"
                    name="categories"
                    value={category}
                    checked={clientCategoriesState.includes(category)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setClientCategoriesState((prev) => [...prev, category]);
                      } else {
                        setClientCategoriesState((prev) => prev.filter((c) => c !== category));
                      }
                    }}
                  />
                  <span>{category}</span>
                </label>
              ))}
            </fieldset>
            <div className="op-form-grid">
              <label className="op-field">
                <span>Mail ID</span>
                <input
                  name="email"
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="name@example.com"
                />
              </label>
              {editingClient && (
                <FormSelect
                  label="Status"
                  name="status"
                  defaultValue={editingClient.status}
                  options={[
                    { value: "Active", label: "Active" },
                    { value: "Inactive", label: "Inactive" },
                  ]}
                  required
                />
              )}
            </div>
          </>
        )}
        {dialog === "employeeExpense" && (
          <>
            <FormSelect
              label="Employee"
              name="employeeId"
              options={employeeOptions}
              required
            />
            <div className="op-form-grid">
              <FormField
                label="Date"
                name="date"
                type="date"
                defaultValue={isoToday()}
                required
              />
              <FormSelect
                label="Category"
                name="category"
                options={[
                  "Breakfast",
                  "Tea",
                  "Ticket",
                  "Railway pass",
                  "Meal",
                  "Puncture repair",
                  "Other",
                ].map((value) => ({ value, label: value }))}
                required
              />
            </div>
            <FormField label="Details" name="description" required />
            <div className="op-form-grid">
              <FormField label="Amount" name="amount" type="number" required />
              <FormSelect
                label="Treatment"
                name="treatment"
                options={[
                  { value: "Business cost", label: "Company paid" },
                  {
                    value: "Employee reimbursement",
                    label: "Reimburse employee",
                  },
                  { value: "Employee deduction", label: "Deduct from salary" },
                ]}
                required
              />
            </div>
          </>
        )}
        {dialog === "advance" && (
          <>
            <p className="op-form-note">
              This amount is recorded against the employee and recovered
              automatically from upcoming salary without reducing pay below
              zero.
            </p>
            <FormSelect
              label="Employee"
              name="employeeId"
              defaultValue={editingAdvance ? editingAdvance.employeeId : (employeeId ?? undefined)}
              options={employeeOptions}
              required
            />
            <div className="op-form-grid">
              <FormField
                label="Advance date"
                name="date"
                type="date"
                defaultValue={editingAdvance ? editingAdvance.date : isoToday()}
                required
              />
              <FormField
                label="Advance amount"
                name="amount"
                type="number"
                min={1}
                defaultValue={editingAdvance ? editingAdvance.amount : undefined}
                required
              />
            </div>
            <FormField
              label="Reason / note"
              name="note"
              defaultValue={editingAdvance ? editingAdvance.note : undefined}
            />
          </>
        )}
        {dialog === "businessExpense" && (
          <label className="op-field">
            <span>
              Client / party
              {normalizedExpenseClientQuery
                ? ` (${expenseClientMatches.length}${expenseClientMatches.length === 100 ? "+" : ""} matches)`
                : ""}
            </span>
            <input
              list="expense-client-options"
              value={expenseClientQuery}
              placeholder="Type client name or phone, then select"
              onChange={(event) => {
                const query = event.target.value;
                const selectedClient = store.clients.find(
                  (client) => expenseClientLabel(client) === query,
                );
                setExpenseClientQuery(query);
                setExpenseClientId(selectedClient?.id ?? 0);
                const legacyInput =
                  event.currentTarget.form?.elements.namedItem("clientName");
                if (legacyInput instanceof HTMLInputElement)
                  legacyInput.value = selectedClient?.firmName ?? "";
              }}
              autoComplete="off"
              required
            />
            <datalist id="expense-client-options">
              {expenseClientMatches.map((client) => (
                <option value={expenseClientLabel(client)} key={client.id} />
              ))}
            </datalist>
          </label>
        )}
        {dialog === "businessExpense" && (
          <>
            <div className="op-form-grid">
              <FormField
                label="Date"
                name="date"
                type="date"
                defaultValue={editingBusinessExpense?.date ?? isoToday()}
                required
              />
              <FormSelect
                label="Account"
                name="category"
                defaultValue={editingBusinessExpense?.category}
                options={[
                  "Maintenance",
                  "Printing",
                  "Pasting",
                  "Bond / banner material",
                  "Self travel",
                  "Miscellaneous",
                ].map((value) => ({ value, label: value }))}
                required
              />
            </div>
            <div className="op-form-grid">
              <FormField
                label="Client / party"
                name="clientName"
                defaultValue={editingBusinessExpense?.clientName}
                required
              />
              <FormField
                label="Supplier / printer name"
                name="paidTo"
                defaultValue={editingBusinessExpense?.paidTo ?? "Ravi Printing"}
                required
              />
            </div>
            <FormField
              label="Work / banner type (optional)"
              name="description"
              defaultValue={editingBusinessExpense?.description}
            />
            <div className="op-form-grid">
              <FormField
                label="Purpose / details"
                name="purpose"
                defaultValue={editingBusinessExpense?.purpose}
              />
              <FormField
                label="Vehicle / reference"
                name="reference"
                defaultValue={editingBusinessExpense?.reference}
              />
            </div>
            <div className="op-form-grid">
              <label className="op-field">
                <span>Quantity / square feet</span>
                <input
                  name="quantity"
                  type="number"
                  min="0"
                  value={expenseQuantity || ""}
                  onChange={(event) =>
                    setExpenseQuantity(Number(event.target.value))
                  }
                />
              </label>
              <FormField
                label="Unit"
                name="unit"
                defaultValue={editingBusinessExpense?.unit ?? "sq ft"}
              />
            </div>
            <div className="op-form-grid">
              <label className="op-field">
                <span>Supplier rate</span>
                <input
                  name="supplierRate"
                  type="number"
                  min="0"
                  step="0.01"
                  value={expenseSupplierRate}
                  onChange={(event) =>
                    setExpenseSupplierRate(event.target.value === "" ? 0 : Number(event.target.value))
                  }
                />
              </label>
              <label className="op-field">
                <span>Discount</span>
                <input
                  name="discount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={expenseDiscount || ""}
                  onChange={(event) =>
                    setExpenseDiscount(Number(event.target.value))
                  }
                  placeholder="Discount amount"
                />
              </label>
            </div>
            <div className="op-form-grid">
              <label className="op-field">
                <span>Supplier billing amount</span>
                <input
                  name="amount"
                  type="number"
                  min="0"
                  value={expenseSupplierBill || ""}
                  placeholder={
                    calculatedSupplierBill
                      ? String(calculatedSupplierBill)
                      : "Auto from quantity × rate - discount"
                  }
                  onChange={(event) =>
                    setExpenseSupplierBill(Number(event.target.value))
                  }
                />
              </label>
            </div>
            <div className="op-form-grid">
              <label className="op-field">
                <span>Amount paid to supplier</span>
                <input
                  name="paidAmount"
                  type="number"
                  min="0"
                  max={calculatedSupplierBill || undefined}
                  value={expensePaid || ""}
                  onChange={(event) =>
                    setExpensePaid(Number(event.target.value))
                  }
                />
              </label>
              <FormField
                label="Supplier payment date"
                name="paidDate"
                type="date"
                defaultValue={editingBusinessExpense?.paidDate}
              />
            </div>
            <label className="op-field">
              <span>Amount charged to client</span>
              <input
                name="clientBillingAmount"
                type="number"
                min="0"
                value={expenseClientBill || ""}
                onChange={(event) =>
                  setExpenseClientBill(Number(event.target.value))
                }
              />
            </label>
            <section className="op-expense-margin">
              <p>
                <span>Supplier bill</span>
                <b>{money(calculatedSupplierBill)}</b>
              </p>
              <p>
                <span>Supplier balance</span>
                <strong>{money(calculatedSupplierBalance)}</strong>
              </p>
              <p>
                <span>Your profit</span>
                <b className={calculatedProfit < 0 ? "loss" : ""}>
                  {money(calculatedProfit)}
                </b>
              </p>
            </section>
          </>
        )}
        {dialog === "company" && (
          <>
            <FormField
              label="Company name"
              name="companyName"
              defaultValue={store.company.name}
              required
            />
            <FormField
              label="Company address"
              name="address"
              defaultValue={store.company.address}
              required
            />
            <div className="op-form-grid">
              <FormField
                label="Mobile number"
                name="mobile"
                defaultValue={store.company.mobile}
                required
              />
              <FormField
                label="Email"
                name="email"
                type="email"
                defaultValue={store.company.email}
              />
            </div>
            <FormField
              label="PAN number"
              name="pan"
              defaultValue={store.company.pan}
            />
            <div className="op-form-grid">
              <FormField
                label="Bank name"
                name="bankName"
                defaultValue={store.company.bankName}
                required
              />
              <FormField
                label="Branch name"
                name="branch"
                defaultValue={store.company.branch}
                required
              />
            </div>
            <FormField
              label="Account holder name"
              name="accountName"
              defaultValue={store.company.accountName}
              required
            />
            <div className="op-form-grid">
              <FormField
                label="Account number"
                name="accountNumber"
                defaultValue={store.company.accountNumber}
                required
              />
              <FormField
                label="IFSC code"
                name="ifsc"
                defaultValue={store.company.ifsc}
                required
              />
            </div>
          </>
        )}
        <footer>
          <Button secondary onClick={close}>
            Cancel
          </Button>
          <Button type="submit">
            <Check size={17} />
            Save
          </Button>
        </footer>
      </form>
    </Modal>
  );
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

function calculateByMode(quantity: number, rate: number, mode: ExpenseCalcMode): number {
  if (mode === "total") return roundCurrency(rate);
  if (mode === "per_1000") return quantity > 0 ? roundCurrency((quantity / 1000) * rate) : 0;
  return quantity > 0 ? roundCurrency(quantity * rate) : roundCurrency(rate);
}

type MaintenanceSizeEntry = {
  key: number;
  width: number;
  height: number;
  count: number;
  rate?: number;
};

type MaintenanceDraftItem = {
  key: number;
  clientId: number;
  clientSearch: string;
  campaignId: number;
  campaignSearch: string;
  description: string;
  qtyInputMode: "direct" | "size";
  sizeEntries: MaintenanceSizeEntry[];
  quantity: number;
  unit: string;
  supplierCalcMode: ExpenseCalcMode;
  supplierRate: number;
  discount: number;
  clientCalcMode: ExpenseCalcMode;
  clientRate: number;
};

function calcSizeEntriesSqFt(entries: MaintenanceSizeEntry[]) {
  return roundCurrency(
    entries.reduce(
      (sum, entry) =>
        sum + (entry.width > 0 && entry.height > 0 ? entry.width * entry.height * (entry.count || 1) : 0),
      0,
    ),
  );
}

function defaultUnitForCategory(category: string, fallback = "sq ft") {
  if (category === "Pamphlet distribution") return "pamphlets";
  if (category === "Pamphlet printing") return "copies";
  if (category === "Printing" || category === "Pasting") return "sq ft";
  if (category) return "units";
  return fallback;
}

function defaultCalcModesForCategory(category: string): {
  supplierCalcMode: ExpenseCalcMode;
  clientCalcMode: ExpenseCalcMode;
} {
  if (category === "Pamphlet distribution") {
    return { supplierCalcMode: "per_1000", clientCalcMode: "per_1000" };
  }
  if (category === "Pamphlet printing") {
    return { supplierCalcMode: "total", clientCalcMode: "total" };
  }
  return { supplierCalcMode: "per_unit", clientCalcMode: "total" };
}

export function MaintenanceEntryForm({
  category,
  expense,
  supplierName,
  store,
  close,
  save,
  saveMany,
}: {
  category?: BusinessExpenseCategory;
  expense?: FleetStore["businessExpenses"][number];
  supplierName?: string;
  store: FleetStore;
  close: () => void;
  save: (expense: BusinessExpense) => void;
  saveMany?: (expenses: BusinessExpense[], openPrint?: boolean) => void;
}) {
  const initialCategory = expense?.category ?? category ?? "";
  const inferSupplierCalcMode = (): ExpenseCalcMode => {
    if (expense?.supplierCalcMode) return expense.supplierCalcMode;
    if (expense) {
      if (
        expense.quantity &&
        expense.quantity > 0 &&
        expense.supplierRate !== undefined &&
        Math.abs(expense.quantity * expense.supplierRate - (expense.amount + (expense.discount ?? 0))) < 0.01
      ) {
        return "per_unit";
      }
      return "total";
    }
    return defaultCalcModesForCategory(initialCategory).supplierCalcMode;
  };
  const initialDefaults = defaultCalcModesForCategory(initialCategory);

  const [date, setDate] = useState(expense?.date ?? isoToday());
  const [paidTo, setPaidTo] = useState(supplierName ?? expense?.paidTo ?? "");
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [items, setItems] = useState<MaintenanceDraftItem[]>(() => [
    {
      key: 1,
      clientId: expense?.clientId ?? 0,
      clientSearch: expense?.clientName ?? "",
      campaignId: expense?.campaignId ?? 0,
      campaignSearch: "",
      description: expense?.description ?? "",
      qtyInputMode:
        (expense?.sizeEntries && expense.sizeEntries.length > 0) || (expense?.sizeWidth && expense?.sizeHeight)
          ? "size"
          : "direct",
      sizeEntries:
        expense?.sizeEntries && expense.sizeEntries.length > 0
          ? expense.sizeEntries.map((entry, idx) => ({
              key: idx + 1,
              width: entry.width,
              height: entry.height,
              count: entry.count || 1,
              ...(entry.rate !== undefined ? { rate: entry.rate } : {}),
            }))
          : [
              {
                key: 1,
                width: expense?.sizeWidth ?? 0,
                height: expense?.sizeHeight ?? 0,
                count: expense?.sizeCount ?? 1,
              },
            ],
      quantity: expense?.quantity ?? 0,
      unit: expense?.unit ?? defaultUnitForCategory(initialCategory),
      supplierCalcMode: inferSupplierCalcMode(),
      supplierRate: expense?.supplierRate ?? expense?.amount ?? 0,
      discount: expense?.discount ?? 0,
      clientCalcMode: expense?.clientCalcMode ?? initialDefaults.clientCalcMode,
      clientRate: expense?.clientRate ?? expense?.clientBillingAmount ?? 0,
    },
  ]);
  const [showReceipt, setShowReceipt] = useState(false);

  const updateItem = (index: number, patch: Partial<MaintenanceDraftItem>) => {
    setItems((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    );
  };

  const handleCategoryChange = (nextCategory: string) => {
    setSelectedCategory(nextCategory);
    if (expense) return;
    const nextUnit = defaultUnitForCategory(nextCategory);
    const { supplierCalcMode, clientCalcMode } = defaultCalcModesForCategory(nextCategory);
    setItems((current) =>
      current.map((item) => ({
        ...item,
        unit: nextUnit,
        supplierCalcMode,
        clientCalcMode,
      })),
    );
  };

  const addDraftItem = () => {
    const last = items[items.length - 1];
    const defaults = defaultCalcModesForCategory(selectedCategory);
    setItems((current) => [
      ...current,
      {
        key: nextId(current.map((item) => ({ id: item.key }))),
        clientId: 0,
        clientSearch: "",
        campaignId: 0,
        campaignSearch: "",
        description: "",
        qtyInputMode: last?.qtyInputMode ?? "direct",
        sizeEntries: [{ key: 1, width: 0, height: 0, count: 1 }],
        quantity: 0,
        unit: last?.unit ?? defaultUnitForCategory(selectedCategory),
        supplierCalcMode: last?.supplierCalcMode ?? defaults.supplierCalcMode,
        supplierRate: 0,
        discount: 0,
        clientCalcMode: last?.clientCalcMode ?? defaults.clientCalcMode,
        clientRate: 0,
      },
    ]);
  };

  const computeRow = (item: MaintenanceDraftItem) => {
    const hasCustomSizeRates =
      item.qtyInputMode === "size" &&
      item.supplierCalcMode === "per_unit" &&
      item.sizeEntries.some((entry) => entry.rate !== undefined);
    const grossAmount = hasCustomSizeRates
      ? roundCurrency(
          item.sizeEntries.reduce((sum, entry) => {
            const sqFt = entry.width > 0 && entry.height > 0 ? entry.width * entry.height * (entry.count || 1) : 0;
            return sum + sqFt * (entry.rate ?? item.supplierRate);
          }, 0),
        )
      : calculateByMode(item.quantity, item.supplierRate, item.supplierCalcMode);
    const netAmount = Math.max(0, roundCurrency(grossAmount - item.discount));
    const clientBillingAmount = calculateByMode(item.quantity, item.clientRate, item.clientCalcMode);
    const profit = clientBillingAmount > 0 ? roundCurrency(clientBillingAmount - netAmount) : 0;
    return { grossAmount, netAmount, clientBillingAmount, profit, hasCustomSizeRates };
  };

  const totals = items.reduce(
    (acc, item) => {
      const row = computeRow(item);
      return {
        gross: roundCurrency(acc.gross + row.grossAmount),
        discount: roundCurrency(acc.discount + item.discount),
        net: roundCurrency(acc.net + row.netAmount),
        client: roundCurrency(acc.client + row.clientBillingAmount),
        profit: roundCurrency(acc.profit + row.profit),
      };
    },
    { gross: 0, discount: 0, net: 0, client: 0, profit: 0 },
  );

  const buildRecords = (): BusinessExpense[] => {
    const resolvedCategory = (category ?? selectedCategory ?? "Printing") as BusinessExpenseCategory;
    const baseId = expense?.id ?? nextId(store.businessExpenses);
    return items.map((item, index) => {
      const campaign = store.campaignBookings.find((c) => c.id === item.campaignId);
      const effectiveClientId = campaign?.clientId ?? item.clientId;
      const client = store.clients.find((c) => c.id === effectiveClientId);
      const manualClientName = item.clientSearch.trim();
      const row = computeRow(item);
      return {
        id: expense ? expense.id : baseId + index,
        date,
        ...(client
          ? { clientId: client.id, clientName: manualClientName || client.firmName }
          : campaign
            ? { clientId: campaign.clientId, clientName: campaign.client.firmName }
            : manualClientName
              ? { clientName: manualClientName }
              : {}),
        ...(campaign ? { campaignId: campaign.id } : {}),
        category: resolvedCategory,
        description: item.description.trim() || `${resolvedCategory || "Maintenance"} work`,
        purpose: expense?.purpose ?? "",
        paidTo: supplierName ?? paidTo.trim(),
        reference: expense?.reference ?? "",
        quantity: item.quantity,
        unit: item.unit,
        ...(item.qtyInputMode === "size"
          ? (() => {
              const validEntries = item.sizeEntries
                .filter((entry) => entry.width > 0 && entry.height > 0)
                .map((entry) => ({
                  width: entry.width,
                  height: entry.height,
                  count: entry.count || 1,
                  ...(entry.rate !== undefined ? { rate: entry.rate } : {}),
                }));
              if (!validEntries.length) return {};
              return {
                sizeEntries: validEntries,
                sizeWidth: validEntries[0].width,
                sizeHeight: validEntries[0].height,
                sizeCount: validEntries[0].count,
              };
            })()
          : {}),
        supplierRate: item.supplierRate,
        supplierCalcMode: item.supplierCalcMode,
        discount: item.discount,
        amount: row.netAmount,
        clientBillingAmount: row.clientBillingAmount,
        clientRate: item.clientRate,
        clientCalcMode: item.clientCalcMode,
        paidAmount: expense?.paidAmount ?? 0,
        payments: expense?.payments ?? [],
      };
    });
  };

  const handleSave = (openPrint = false) => {
    const built = buildRecords();
    if (saveMany) {
      saveMany(built, openPrint);
      return;
    }
    if (built[0]) save(built[0]);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    handleSave(false);
  };

  const categories = maintenanceWorkCategories;
  const calcModeOptions: { value: ExpenseCalcMode; label: string }[] = [
    { value: "per_1000", label: "Per 1,000" },
    { value: "per_unit", label: "Per unit / copy" },
    { value: "total", label: "Total / lump sum" },
  ];
  const quantityLabel =
    selectedCategory === "Pamphlet distribution"
      ? "Quantity (pamphlets)"
      : selectedCategory === "Pamphlet printing"
        ? "Quantity (copies)"
        : "Quantity / sq ft";

  return (
    <Modal
      title={
        expense
          ? "Edit maintenance work"
          : supplierName
            ? `Add charge · ${supplierName}`
            : "Add maintenance work"
      }
      width="min(980px, 96vw)"
      close={close}
    >
      <form className="op-form" onSubmit={submit}>
        <div className="op-form-grid">
          <label className="op-field">
            <span>Date</span>
            <input
              name="date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </label>
          <label className="op-field">
            <span>Work category</span>
            <select
              name="category"
              value={category ?? selectedCategory}
              onChange={(event) => handleCategoryChange(event.target.value)}
              disabled={Boolean(category)}
              required
            >
              <option value="">Select</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "Printing" ? "Banner printing" : cat}
                </option>
              ))}
            </select>
          </label>
        </div>

        {supplierName ? (
          <p className="op-form-note">
            Supplier: <b>{supplierName}</b>
          </p>
        ) : (
          <label className="op-field">
            <span>Supplier profile name</span>
            <input
              name="paidTo"
              value={paidTo}
              onChange={(event) => setPaidTo(event.target.value)}
              required
            />
          </label>
        )}

        <div className="op-section-title" style={{ margin: "6px 0 0" }}>
          <h2>{expense ? "Bill details" : `Bill items (${items.length})`}</h2>
          {!expense && (
            <Button secondary onClick={addDraftItem}>
              <Plus size={16} />
              Add bill
            </Button>
          )}
        </div>

        <div className="op-maintenance-items">
          {items.map((item, index) => {
            const row = computeRow(item);
            const supplierRateLabel =
              item.supplierCalcMode === "per_1000"
                ? "Supplier rate / 1,000"
                : item.supplierCalcMode === "total"
                  ? "Supplier total charge"
                  : "Supplier rate / unit";
            const clientRateLabel =
              item.clientCalcMode === "per_1000"
                ? "Client rate / 1,000"
                : item.clientCalcMode === "total"
                  ? "Amount charged to client (total)"
                  : "Client rate / unit";

            return (
              <div className="op-maintenance-item-card" key={item.key}>
                {items.length > 1 && (
                  <div className="op-maintenance-item-header">
                    <strong>Bill #{index + 1}</strong>
                    <button
                      type="button"
                      className="op-icon"
                      title={`Remove bill #${index + 1}`}
                      onClick={() =>
                        setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
                <div className="op-form-grid">
                  <label className="op-field">
                    <span>Supplied to client (optional)</span>
                    <input
                      value={item.clientSearch}
                      placeholder="Search or enter client name"
                      onChange={(event) => updateItem(index, { clientSearch: event.target.value })}
                    />
                    <select
                      value={item.clientId || ""}
                      onChange={(event) => {
                        const id = Number(event.target.value);
                        const firm = store.clients.find((client) => client.id === id)?.firmName ?? "";
                        updateItem(index, { clientId: id, clientSearch: firm });
                      }}
                    >
                      <option value="">No linked client</option>
                      {store.clients
                        .filter((client) =>
                          `${client.firmName} ${client.mobile}`
                            .toLowerCase()
                            .includes(item.clientSearch.trim().toLowerCase()),
                        )
                        .map((client) => (
                          <option value={client.id} key={client.id}>
                            {client.firmName} · {client.mobile}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="op-field">
                    <span>From campaign (optional)</span>
                    <input
                      placeholder="Search campaign by client or date"
                      value={item.campaignSearch}
                      onChange={(event) => updateItem(index, { campaignSearch: event.target.value })}
                    />
                    <select
                      value={item.campaignId || ""}
                      onChange={(event) => {
                        const id = Number(event.target.value);
                        const camp = store.campaignBookings.find((c) => c.id === id);
                        updateItem(index, {
                          campaignId: id,
                          ...(camp ? { clientId: camp.clientId, clientSearch: camp.client.firmName } : {}),
                        });
                      }}
                    >
                      <option value="">No linked campaign</option>
                      {store.campaignBookings
                        .filter((campaign) => {
                          const query = item.campaignSearch.trim().toLowerCase();
                          if (!query) return true;
                          return (
                            campaign.client.firmName.toLowerCase().includes(query) ||
                            (campaign.client.ownerName || "").toLowerCase().includes(query) ||
                            campaign.client.mobile.includes(query) ||
                            campaign.startDate.includes(query) ||
                            campaign.endDate.includes(query) ||
                            String(campaign.id).includes(query)
                          );
                        })
                        .map((campaign) => (
                          <option value={campaign.id} key={campaign.id}>
                            {campaign.client.firmName} · {fmt(campaign.startDate)} to {fmt(campaign.endDate)}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>

                <label className="op-field">
                  <span>Work / item details (optional)</span>
                  <input
                    value={item.description}
                    onChange={(event) => updateItem(index, { description: event.target.value })}
                    placeholder="e.g. Banner printing 10x5, Flex, Pamphlets"
                  />
                </label>

                <div className="op-form-grid op-maintenance-row-fields">
                  <label className="op-field">
                    <span>Quantity type</span>
                    <select
                      value={item.qtyInputMode}
                      onChange={(event) => {
                        const mode = event.target.value as "direct" | "size";
                        if (mode === "size") {
                          const calcSqFt = calcSizeEntriesSqFt(item.sizeEntries);
                          updateItem(index, {
                            qtyInputMode: "size",
                            quantity: calcSqFt > 0 ? calcSqFt : item.quantity,
                            unit: "sq ft",
                          });
                        } else {
                          updateItem(index, { qtyInputMode: "direct" });
                        }
                      }}
                    >
                      <option value="direct">Direct qty / sq ft</option>
                      <option value="size">Size × Size (auto sq ft)</option>
                    </select>
                  </label>
                  {item.qtyInputMode === "size" ? (
                    <label className="op-field">
                      <span>Total sq ft (auto)</span>
                      <input
                        type="number"
                        value={item.quantity || 0}
                        readOnly
                        style={{ background: "#edf3f0", color: "#1d4d3e", fontWeight: 700 }}
                      />
                    </label>
                  ) : (
                    <>
                      <label className="op-field">
                        <span>{quantityLabel}</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.quantity || ""}
                          onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })}
                        />
                      </label>
                      <label className="op-field">
                        <span>Unit</span>
                        <select
                          value={item.unit}
                          onChange={(event) => updateItem(index, { unit: event.target.value })}
                        >
                          <option value="sq ft">Square feet</option>
                          <option value="units">Units</option>
                          <option value="copies">Copies</option>
                          <option value="pamphlets">Pamphlets</option>
                          <option value="job">Job</option>
                        </select>
                      </label>
                    </>
                  )}
                  <label className="op-field">
                    <span>Supplier calculation</span>
                    <select
                      value={item.supplierCalcMode}
                      onChange={(event) =>
                        updateItem(index, { supplierCalcMode: event.target.value as ExpenseCalcMode })
                      }
                    >
                      {calcModeOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="op-field">
                    <span>{supplierRateLabel}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.supplierRate || ""}
                      onChange={(event) =>
                        updateItem(index, {
                          supplierRate: event.target.value === "" ? 0 : Number(event.target.value),
                        })
                      }
                      placeholder={
                        item.supplierCalcMode === "per_1000"
                          ? "e.g. 300"
                          : item.supplierCalcMode === "total"
                            ? "e.g. 25700"
                            : "Rate"
                      }
                    />
                  </label>
                  <label className="op-field">
                    <span>Discount (optional)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.discount || ""}
                      onChange={(event) => updateItem(index, { discount: Number(event.target.value) })}
                      placeholder="Discount"
                    />
                  </label>
                  <label className="op-field">
                    <span>Client calculation</span>
                    <select
                      value={item.clientCalcMode}
                      onChange={(event) =>
                        updateItem(index, { clientCalcMode: event.target.value as ExpenseCalcMode })
                      }
                    >
                      {calcModeOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="op-field">
                    <span>{clientRateLabel}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.clientRate || ""}
                      onChange={(event) =>
                        updateItem(index, {
                          clientRate: event.target.value === "" ? 0 : Number(event.target.value),
                        })
                      }
                      placeholder={
                        item.clientCalcMode === "per_1000"
                          ? "e.g. 300"
                          : item.clientCalcMode === "total"
                            ? "e.g. 29500"
                            : "Client rate"
                      }
                    />
                  </label>
                </div>

                {item.qtyInputMode === "size" && (
                  <div className="op-size-list">
                    <div className="op-size-list-head">
                      <span>Banner sizes ({item.sizeEntries.length})</span>
                      <Button
                        secondary
                        onClick={() => {
                          const nextKey = nextId(item.sizeEntries.map((entry) => ({ id: entry.key })));
                          const nextEntries = [...item.sizeEntries, { key: nextKey, width: 0, height: 0, count: 1 }];
                          updateItem(index, {
                            sizeEntries: nextEntries,
                            quantity: calcSizeEntriesSqFt(nextEntries),
                            unit: "sq ft",
                          });
                        }}
                      >
                        <Plus size={15} />
                        Add sq ft
                      </Button>
                    </div>
                    {item.sizeEntries.map((sizeEntry, sizeIndex) => {
                      const entrySqFt =
                        sizeEntry.width > 0 && sizeEntry.height > 0
                          ? roundCurrency(sizeEntry.width * sizeEntry.height * (sizeEntry.count || 1))
                          : 0;
                      const updateSizeEntry = (patch: Partial<MaintenanceSizeEntry>) => {
                        const nextEntries = item.sizeEntries.map((entry, idx) =>
                          idx === sizeIndex ? { ...entry, ...patch } : entry,
                        );
                        updateItem(index, {
                          sizeEntries: nextEntries,
                          quantity: calcSizeEntriesSqFt(nextEntries),
                          unit: "sq ft",
                        });
                      };
                      return (
                        <div className="op-size-row" key={sizeEntry.key}>
                          <div className="op-field">
                            <span>Size #{sizeIndex + 1} (Width × Height ft)</span>
                            <div className="op-size-pair">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                aria-label={`Size ${sizeIndex + 1} width in feet`}
                                value={sizeEntry.width || ""}
                                placeholder="Width"
                                onChange={(event) =>
                                  updateSizeEntry({ width: Math.max(0, Number(event.target.value)) })
                                }
                              />
                              <span aria-hidden="true">×</span>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                aria-label={`Size ${sizeIndex + 1} height in feet`}
                                value={sizeEntry.height || ""}
                                placeholder="Height"
                                onChange={(event) =>
                                  updateSizeEntry({ height: Math.max(0, Number(event.target.value)) })
                                }
                              />
                            </div>
                          </div>
                          <label className="op-field">
                            <span>No. of banners</span>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={sizeEntry.count || ""}
                              placeholder="1"
                              onChange={(event) =>
                                updateSizeEntry({ count: Math.max(1, Number(event.target.value) || 1) })
                              }
                            />
                          </label>
                          <label className="op-field">
                            <span>Rate / sq ft</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={sizeEntry.rate ?? ""}
                              placeholder={item.supplierRate ? String(item.supplierRate) : "Default"}
                              onChange={(event) =>
                                updateSizeEntry({
                                  rate: event.target.value === "" ? undefined : Math.max(0, Number(event.target.value)),
                                })
                              }
                            />
                          </label>
                          <div className="op-size-sqft-pill">
                            <span>Sq ft</span>
                            <b>{entrySqFt.toLocaleString("en-IN")}</b>
                            {entrySqFt > 0 && item.supplierCalcMode === "per_unit" && (sizeEntry.rate ?? item.supplierRate) > 0 && (
                              <small>{money(roundCurrency(entrySqFt * (sizeEntry.rate ?? item.supplierRate)))}</small>
                            )}
                          </div>
                          {item.sizeEntries.length > 1 && (
                            <button
                              type="button"
                              className="op-icon"
                              title={`Remove size #${sizeIndex + 1}`}
                              onClick={() => {
                                const nextEntries = item.sizeEntries.filter((_, idx) => idx !== sizeIndex);
                                updateItem(index, {
                                  sizeEntries: nextEntries,
                                  quantity: calcSizeEntriesSqFt(nextEntries),
                                  unit: "sq ft",
                                });
                              }}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {items.length > 1 && (
                  <div className="op-maintenance-item-figures">
                    <span>
                      Supplier bill: <b>{money(row.netAmount)}</b>
                    </span>
                    <span>
                      Client: <b>{money(row.clientBillingAmount)}</b>
                    </span>
                    <span className={row.profit < 0 ? "op-loss" : "op-profit"}>
                      Profit: <b>{money(row.profit)}</b>
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <section className="op-maintenance-calculation">
          <span>Gross charge</span>
          <strong>{money(totals.gross)}</strong>
          {totals.discount > 0 && (
            <>
              <span>Discount</span>
              <strong className="op-profit">- {money(totals.discount)}</strong>
            </>
          )}
          <span>Calculated net supplier bill</span>
          <strong>{money(totals.net)}</strong>
          <small>
            {items.length > 1
              ? `${items.length} bills combined`
              : items[0] && computeRow(items[0]).hasCustomSizeRates
                ? `${items[0].sizeEntries
                    .filter((entry) => entry.width > 0 && entry.height > 0)
                    .map((entry) => {
                      const sqFt = roundCurrency(entry.width * entry.height * (entry.count || 1));
                      const rate = entry.rate ?? items[0].supplierRate;
                      return `${sqFt}×${money(rate)}`;
                    })
                    .join(" + ")}${items[0].discount > 0 ? ` − ${money(items[0].discount)} discount` : ""}`
                : items[0]?.supplierCalcMode === "per_1000"
                ? items[0].quantity > 0
                  ? `(${items[0].quantity.toLocaleString("en-IN")} ÷ 1,000) × ${money(items[0].supplierRate)}${items[0].discount > 0 ? ` − ${money(items[0].discount)} discount` : ""}`
                  : "Enter quantity to calculate at rate per 1,000"
                : items[0]?.supplierCalcMode === "total"
                  ? items[0].quantity > 0
                    ? `${items[0].quantity.toLocaleString("en-IN")} ${items[0].unit || "units"} · ${money(items[0].supplierRate)} total (${money(roundCurrency((items[0].supplierRate / items[0].quantity) * 1000))}/1,000)${items[0].discount > 0 ? ` − ${money(items[0].discount)} discount` : ""}`
                    : `${money(items[0]?.supplierRate ?? 0)} lump sum${items[0]?.discount > 0 ? ` − ${money(items[0].discount)} discount` : ""}`
                  : items[0]?.quantity > 0
                    ? `${items[0].quantity.toLocaleString("en-IN")} × ${money(items[0].supplierRate)}${items[0].discount > 0 ? ` − ${money(items[0].discount)} discount` : ""}`
                    : (items[0]?.discount ?? 0) > 0
                      ? `${money(items[0]?.supplierRate ?? 0)} − ${money(items[0]?.discount ?? 0)} discount`
                      : "Enter quantity for quantity × rate, or switch calculation to Total / lump sum"}
          </small>
          <span>Amount charged to client</span>
          <strong>{money(totals.client)}</strong>
          {items.length === 1 && totals.client > 0 && (
            <small>
              {items[0].clientCalcMode === "per_1000" && items[0].quantity > 0
                ? `(${items[0].quantity.toLocaleString("en-IN")} ÷ 1,000) × ${money(items[0].clientRate)}`
                : items[0].clientCalcMode === "total" && items[0].quantity > 0
                  ? `${items[0].quantity.toLocaleString("en-IN")} ${items[0].unit || "units"} · ${money(items[0].clientRate)} total (${money(roundCurrency((items[0].clientRate / items[0].quantity) * 1000))}/1,000)`
                  : items[0].clientCalcMode === "per_unit" && items[0].quantity > 0
                    ? `${items[0].quantity.toLocaleString("en-IN")} × ${money(items[0].clientRate)}`
                    : "Total billed to client"}
            </small>
          )}
          <span>Calculated profit</span>
          <strong className={totals.profit < 0 ? "op-loss" : "op-profit"}>
            {money(totals.profit)}
          </strong>
        </section>
        <footer>
          <Button secondary onClick={close}>
            Cancel
          </Button>
          {(expense?.paidAmount || (expense?.payments?.length ?? 0) > 0) && (
            <Button secondary onClick={() => setShowReceipt(true)}>
              <Printer size={16} />
              Generate receipt
            </Button>
          )}
          {!expense && saveMany && (
            <Button
              secondary
              onClick={() => {
                const form = document.activeElement?.closest("form");
                if (form && !form.reportValidity()) return;
                handleSave(true);
              }}
            >
              <Printer size={16} />
              {items.length > 1 ? `Save & print (${items.length})` : "Save & print"}
            </Button>
          )}
          <Button type="submit">
            <Check size={17} />
            {expense ? "Save record" : items.length > 1 ? `Save ${items.length} bills` : "Save record"}
          </Button>
        </footer>
      </form>
      {showReceipt && (
        <MaintenancePaymentReceiptModal
          store={store}
          paidTo={supplierName ?? expense?.paidTo ?? "Supplier"}
          description={expense?.description}
          category={expense?.category ?? category}
          payment={{
            date: expense?.paidDate ?? expense?.date ?? isoToday(),
            amount: expense?.paidAmount || (expense?.payments?.[0]?.amount ?? totals.net),
            mode: expense?.payments?.[0]?.mode ?? "Cash",
            reference: expense?.reference,
          }}
          close={() => setShowReceipt(false)}
        />
      )}
    </Modal>
  );
}