"use client";

import {
  Banknote,
  Check,
  CircleDollarSign,
  FileText,
  Gauge,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Trash2,
  TrendingDown,
  WalletCards,
  X,
} from "lucide-react";
import Image from "next/image";
import React, { FormEvent, useState } from "react";
import {
  inclusiveDays,
  FleetStore,
  OtherBill,
  OtherBillCategory,
  OtherBillItem,
  PaymentMode,
} from "./fleet-domain";
import {
  Button,
  FormField,
  FormSelect,
  Modal,
  Row,
  Status,
  Table,
} from "./operations-components";
import { InvoiceHeader } from "./invoice-header";
import { Metric, PageHead } from "./operations-reports";
import {
  amount,
  fmt,
  input,
  isoToday,
  money,
  nextId,
  otherBillBalance,
  otherBillCost,
  otherBillPaid,
  otherBillProfit,
  billLoss,
} from "./operations-utils";
import { RecordLossModal } from "./operations-billing";

const CALENDAR_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function calendarMonthLabel(value: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  if (match) return CALENDAR_MONTHS[Number(match[2]) - 1];
  return CALENDAR_MONTHS.find((month) => month.toLowerCase() === value.toLowerCase()) ?? value;
}

function OtherBillForm({
  store,
  bill,
  close,
  save,
}: {
  store: FleetStore;
  bill?: OtherBill | null;
  close: () => void;
  save: (bill: OtherBill) => void;
}) {
  const [clientId, setClientId] = useState(
    bill?.clientId ?? store.clients[0]?.id ?? 0,
  );
  const [clientSearch, setClientSearch] = useState("");
  const [category, setCategory] = useState<OtherBillCategory>(
    bill?.category ?? "Paper",
  );
  const [subject, setSubject] = useState(bill?.subject ?? "");
  const [discount, setDiscount] = useState(bill?.discount ?? 0);
  const [enableLoss, setEnableLoss] = useState<boolean>((bill?.lossAmount ?? 0) > 0);
  const [lossAmount, setLossAmount] = useState<number>(bill?.lossAmount ?? 0);
  const [lossReason, setLossReason] = useState<string>(bill?.lossReason ?? "Client underpayment settlement");
  const [lossDate, setLossDate] = useState<string>(bill?.lossDate ?? isoToday());
  const selectedClient =
    store.clients.find((item) => item.id === clientId) ||
    (bill && bill.clientId === clientId
      ? {
          id: bill.clientId,
          firmName: bill.client.firmName,
          ownerName: bill.client.ownerName,
          address: bill.client.address,
          mobile: bill.client.mobile,
          email: bill.client.email,
        }
      : store.clients[0]);
  const normalizedSearch = clientSearch.trim().toLowerCase();
  const matchingClients = normalizedSearch
    ? store.clients.filter((client) =>
        `${client.firmName} ${client.ownerName ?? ""} ${client.mobile ?? ""}`
          .toLowerCase()
          .includes(normalizedSearch),
      )
    : store.clients;
  const [items, setItems] = useState<OtherBillItem[]>(
    (
      bill?.items ?? [
        {
          id: 1,
          description: "",
          quantity: 1,
          unit: "copies",
          rate: 0,
          amount: 0,
          costRate: 0,
          costAmount: 0,
          months: [],
          adCount: 1,
        },
      ]
    ).map((item) => ({ ...item })),
  );
  const updateItem = (index: number, patch: Partial<(typeof items)[number]>) =>
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    );
  const itemQuantity = (item: (typeof items)[number]) =>
    category === "Calendar" && item.months
      ? item.months.length
      : category !== "Pamphlet" && item.fromDate && item.toDate && item.toDate >= item.fromDate
        ? inclusiveDays(item.fromDate, item.toDate)
        : item.quantity;
  const billableQuantity = (item: (typeof items)[number]) =>
    itemQuantity(item) * (category === "Calendar" ? (item.adCount ?? 1) : 1);
  const subtotal = items.reduce(
    (sum, item) => sum + billableQuantity(item) * item.rate,
    0,
  );
  const total = Math.max(0, subtotal - discount);
  const activeLoss = enableLoss ? (Number(lossAmount) || 0) : 0;
  const currentPaid = (bill?.payments ?? []).reduce((sum, p) => sum + p.amount, 0);
  const remainingBalance = Math.max(0, total - currentPaid - activeLoss);
  const costTotal = items.reduce(
    (sum, item) => sum + billableQuantity(item) * (item.costRate ?? 0),
    0,
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget),
      client =
        store.clients.find((item) => item.id === clientId) ||
        (bill && bill.clientId === clientId
          ? {
              id: bill.clientId,
              firmName: bill.client.firmName,
              ownerName: bill.client.ownerName,
              address: bill.client.address,
              mobile: bill.client.mobile,
              email: bill.client.email,
            }
          : undefined);
    if (
      !client ||
      !items.length ||
      items.some((item) => !item.description.trim())
      || (category !== "Calendar" && category !== "Pamphlet" && items.some((item) => item.fromDate && item.toDate && item.toDate < item.fromDate))
      || (category === "Calendar" && items.some((item) => item.months && item.months.length === 0))
    )
      return;
    const savedItems = items.map((item, index) => ({
      ...item,
      id: index + 1,
      quantity: itemQuantity(item),
      ...(category === "Calendar"
        ? { fromDate: undefined, toDate: undefined, publishingDate: undefined }
        : category === "Pamphlet"
          ? { fromDate: undefined, toDate: undefined }
          : {}),
      amount: billableQuantity(item) * item.rate,
      costAmount: billableQuantity(item) * (item.costRate ?? 0),
    }));
    let cleanPayments = [...(bill?.payments ?? [])];
    const rawPaid = cleanPayments.reduce((sum, p) => sum + p.amount, 0);
    if (activeLoss > 0 && (rawPaid + activeLoss) > total) {
      let excess = (rawPaid + activeLoss) - total;
      for (let i = cleanPayments.length - 1; i >= 0 && excess > 0; i--) {
        const deduction = Math.min(cleanPayments[i].amount, excess);
        cleanPayments[i] = { ...cleanPayments[i], amount: cleanPayments[i].amount - deduction };
        excess -= deduction;
      }
      cleanPayments = cleanPayments.filter((p) => p.amount > 0);
    }
    const finalPaid = cleanPayments.reduce((sum, payment) => sum + payment.amount, 0);
    save({
      id: bill?.id ?? nextId(store.otherBills),
      number: bill?.number ?? store.nextOtherBillNumber,
      billDate: input(data, "billDate"),
      subject: subject.trim() || undefined,
      clientId: client.id,
      client: {
        firmName: client.firmName,
        ownerName: client.ownerName,
        address: client.address,
        mobile: client.mobile,
        email: client.email,
      },
      category,
      items: savedItems,
      payments: cleanPayments,
      total,
      discount,
      lossAmount: activeLoss > 0 ? activeLoss : undefined,
      lossReason: activeLoss > 0 ? lossReason.trim() : undefined,
      lossDate: activeLoss > 0 ? lossDate : undefined,
      status: (finalPaid + activeLoss) >= total ? "Paid" : "Pending",
    });
  };
  return (
    <Modal
      title={
        bill
          ? `Edit other bill OTH-${String(bill.number).padStart(4, "0")}`
          : "New paper / calendar bill"
      }
      close={close}
    >
      <form className="op-form op-other-bill-form" onSubmit={submit}>
        <div className="op-form-grid">
          <div className="op-field" style={{ position: "relative" }}>
            <span>Client profile</span>
            <input
              placeholder="Search client name or number"
              value={clientSearch}
              onChange={(event) => setClientSearch(event.target.value)}
            />
            {clientSearch.trim() && (
              <div
                style={{
                  maxHeight: 180,
                  overflowY: "auto",
                  border: "1px solid #cdd8d3",
                  borderRadius: 6,
                  background: "white",
                  boxShadow: "0 4px 14px rgba(0,0,0,0.12)",
                  display: "flex",
                  flexDirection: "column",
                  marginTop: -2,
                  zIndex: 20,
                }}
              >
                {matchingClients.length > 0 ? (
                  matchingClients.slice(0, 15).map((client) => (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => {
                        setClientId(client.id);
                        setClientSearch("");
                      }}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-start",
                        padding: "8px 12px",
                        border: "none",
                        borderBottom: "1px solid #f0f2f5",
                        background: client.id === clientId ? "#e8f4f0" : "transparent",
                        cursor: "pointer",
                        textAlign: "left",
                        width: "100%",
                      }}
                    >
                      <span style={{ fontWeight: 600, color: "#172321", fontSize: 13 }}>
                        {client.firmName}
                      </span>
                      <span style={{ fontSize: 11, color: "#61716b" }}>
                        {client.ownerName ? `${client.ownerName} · ` : ""}
                        {client.mobile || "No phone"}
                      </span>
                    </button>
                  ))
                ) : (
                  <div style={{ padding: "10px 12px", fontSize: 12, color: "#61716b" }}>
                    No clients matching &quot;{clientSearch}&quot;
                  </div>
                )}
              </div>
            )}
            <select
              value={
                matchingClients.some((client) => client.id === clientId)
                  ? clientId
                  : selectedClient?.id ?? ""
              }
              onChange={(event) => {
                const nextId = Number(event.target.value);
                if (nextId) setClientId(nextId);
              }}
              required
            >
              {!matchingClients.some((client) => client.id === clientId) && selectedClient && (
                <option value={selectedClient.id}>
                  {selectedClient.firmName} · {selectedClient.ownerName || selectedClient.mobile} (Currently selected)
                </option>
              )}
              {matchingClients.map((client) => (
                <option value={client.id} key={client.id}>
                  {client.firmName} · {client.ownerName || client.mobile}
                </option>
              ))}
            </select>
            {selectedClient && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  marginTop: 2,
                  fontSize: 12,
                  color: "#1f6a53",
                  fontWeight: 600,
                }}
              >
                <Check size={14} />
                <span>
                  Selected: {selectedClient.firmName}
                  {selectedClient.ownerName ? ` · ${selectedClient.ownerName}` : ""}
                </span>
              </div>
            )}
          </div>
          <label className="op-field">
            <span>Bill category</span>
            <select
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as OtherBillCategory)
              }
            >
              <option>Paper</option>
              <option>Calendar</option>
              <option>Pamphlet</option>
              <option>Other</option>
            </select>
          </label>
        </div>
        <div className="op-form-grid">
          <FormField
            label="Bill date"
            name="billDate"
            type="date"
            defaultValue={bill?.billDate ?? isoToday()}
            required
          />
          <label className="op-field">
            <span>Subject title (optional)</span>
            <input
              type="text"
              placeholder="e.g. Newspaper / Calendar Advertisement"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            />
          </label>
        </div>
        <div className="op-section-title">
          <h2>Bill items</h2>
          <Button
            secondary
            onClick={() =>
              setItems((current) => [
                ...current,
                {
                  id: nextId(current),
                  description: "",
                  quantity: 1,
                  unit: category === "Paper" ? "copies" : "pieces",
                  rate: 0,
                  amount: 0,
                  costRate: 0,
                  costAmount: 0,
                  months: [],
                  adCount: 1,
                },
              ])
            }
          >
            <Plus size={16} />
            Add item
          </Button>
        </div>
        {items.map((item, index) => (
          <div
            className={`op-other-bill-item${
              category === "Calendar"
                ? " op-calendar-bill-item"
                : category === "Pamphlet"
                  ? " op-pamphlet-bill-item"
                  : ""
            }`}
            key={item.id}
          >
            {category === "Calendar" && <div className="op-calendar-item-header"><div><strong>Calendar item {index + 1}</strong><span>Enter the details and choose the months to bill.</span></div></div>}
            <label className={category === "Calendar" ? "op-calendar-description" : undefined}>
              <span>Item description</span>
              <input
                value={item.description}
                onChange={(event) =>
                  updateItem(index, { description: event.target.value })
                }
                required
              />
            </label>
            {category === "Calendar" ? <>
              <div className="op-calendar-months">
                <span>Months</span>
                <small>Choose one or more months, or use a shortcut.</small>
                <div className="op-calendar-month-picker">
                  <button type="button" onClick={() => updateItem(index, { months: CALENDAR_MONTHS.slice(0, 6) })}>Jan–Jun</button>
                  <button type="button" onClick={() => updateItem(index, { months: CALENDAR_MONTHS.slice(6) })}>Jul–Dec</button>
                  <button type="button" onClick={() => updateItem(index, { months: [...CALENDAR_MONTHS] })}>All 12 months</button>
                  <button type="button" onClick={() => updateItem(index, { months: [] })}>Clear</button>
                </div>
                <div className="op-calendar-month-list">
                  {CALENDAR_MONTHS.map((month) => {
                    const selected = (item.months ?? []).some((value) => calendarMonthLabel(value) === month);
                    return <button type="button" key={month} aria-pressed={selected} onClick={() => updateItem(index, { months: selected ? (item.months ?? []).filter((value) => calendarMonthLabel(value) !== month) : [...(item.months ?? []), month].sort((a, b) => CALENDAR_MONTHS.indexOf(a) - CALENDAR_MONTHS.indexOf(b)) })}>{month}</button>;
                  })}
                  {(item.months ?? []).filter((month) => !CALENDAR_MONTHS.includes(calendarMonthLabel(month))).map((month, monthIndex) => <button type="button" key={`${month}-${monthIndex}`} onClick={() => updateItem(index, { months: (item.months ?? []).filter((_, index) => index !== (item.months ?? []).indexOf(month)) })} aria-label={`Remove ${month}`}>{month} <X size={14} /></button>)}
                </div>
                {item.months && <small>{item.months.length ? `Selected: ${item.months.map(calendarMonthLabel).join(", ")}` : "Select at least one month."}</small>}
                {!item.months && <small>Older bill: {item.quantity} month(s) recorded. Select months to update the selection.</small>}
              </div>
              <label className="op-calendar-size"><span>Calendar size</span><select required value={item.calendarSize ?? ""} onChange={(event) => updateItem(index, { calendarSize: event.target.value as "Short" | "Big" })}>
                <option value="">Select size</option>
                <option value="Short">Short calendar</option>
                <option value="Big">Big calendar</option>
              </select></label>
              <div className="op-calendar-pricing-heading"><strong>Quantity &amp; pricing</strong><span>Rates are per ad, per month.</span></div>
              <label className="op-calendar-count"><span>Months selected</span><input type="text" value={itemQuantity(item)} readOnly /></label>
              <label className="op-calendar-ads"><span>Number of ads</span><input type="number" min="1" step="1" required value={item.adCount ?? 1} onChange={(event) => updateItem(index, { adCount: Math.max(1, Number(event.target.value)) })} /></label>
            </> : category === "Pamphlet" ? <>
            <label>
              <span>Distribution date</span>
              <input type="date" value={item.publishingDate ?? ""} onChange={(event) => updateItem(index, { publishingDate: event.target.value })} />
            </label>
            <label>
              <span>Qty</span>
              <input type="number" min="0" step="1" value={item.quantity} onChange={(event) => updateItem(index, { quantity: Math.max(0, Number(event.target.value)) })} />
            </label>
            </> : <>
            <label>
              <span>From date</span>
              <input
                type="date"
                value={item.fromDate ?? ""}
                onChange={(event) => {
                  const fromDate = event.target.value;
                  const qty =
                    fromDate && item.toDate && item.toDate >= fromDate
                      ? inclusiveDays(fromDate, item.toDate)
                      : item.quantity;
                  updateItem(index, { fromDate, quantity: qty });
                }}
              />
            </label>
            <label>
              <span>To date</span>
              <input
                type="date"
                value={item.toDate ?? ""}
                onChange={(event) => {
                  const toDate = event.target.value;
                  const qty =
                    item.fromDate && toDate && toDate >= item.fromDate
                      ? inclusiveDays(item.fromDate, toDate)
                      : item.quantity;
                  updateItem(index, { toDate, quantity: qty });
                }}
              />
            </label>
            <label>
              <span>Publishing date</span>
              <input type="date" value={item.publishingDate ?? ""} onChange={(event) => updateItem(index, { publishingDate: event.target.value })} />
            </label>
            <label>
              <span>Days / months (optional)</span>
              <input type="number" min="0" step="1" value={item.quantity} onChange={(event) => updateItem(index, { quantity: Math.max(0, Number(event.target.value)) })} />
            </label>
            </>}
            <label className={category === "Calendar" ? "op-calendar-client-rate" : undefined}>
              <span>
                {category === "Calendar"
                  ? "Client rate / ad / month"
                  : category === "Pamphlet"
                    ? "Client rate / qty"
                    : "Client rate / day or month"}
              </span>
              <input
                type="number"
                min="0"
                value={item.rate}
                onChange={(event) =>
                  updateItem(index, { rate: Number(event.target.value) })
                }
              />
            </label>
            <label className={category === "Calendar" ? "op-calendar-supplier-rate" : undefined}>
              <span>
                {category === "Calendar"
                  ? "Supplier rate / ad / month"
                  : category === "Pamphlet"
                    ? "Supplier rate / qty"
                    : "Supplier rate / day or month"}
              </span>
              <input
                type="number"
                min="0"
                value={item.costRate ?? 0}
                onChange={(event) =>
                  updateItem(index, { costRate: Number(event.target.value) })
                }
              />
            </label>
            <div className="op-other-bill-item-figures">
              {category === "Calendar" && <span>Item amount</span>}
              <strong>{money(billableQuantity(item) * item.rate)}</strong>
              <small className={billableQuantity(item) * (item.rate - (item.costRate ?? 0)) < 0 ? "op-loss" : "op-profit"}>
                Profit: {money(billableQuantity(item) * (item.rate - (item.costRate ?? 0)))}
              </small>
            </div>
            <button
              type="button"
              title="Remove item"
              aria-label={`Remove item ${index + 1}`}
              onClick={() =>
                setItems((current) =>
                  current.filter((_, itemIndex) => itemIndex !== index),
                )
              }
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <div
          style={{
            padding: "12px 14px",
            borderRadius: "8px",
            background: enableLoss ? "#fff5f5" : "#f8faf9",
            border: `1px solid ${enableLoss ? "#fed7d7" : "#e2e8f0"}`,
            display: "grid",
            gap: "8px",
            marginTop: "10px",
          }}
        >
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              cursor: "pointer",
              fontWeight: 600,
              color: enableLoss ? "#9b2c2c" : "#2d3748",
              fontSize: "13px",
            }}
          >
            <input
              type="checkbox"
              checked={enableLoss}
              onChange={(e) => {
                setEnableLoss(e.target.checked);
                if (e.target.checked && (!lossAmount || lossAmount <= 0)) {
                  setLossAmount(remainingBalance > 0 ? remainingBalance : 0);
                }
              }}
              style={{ width: "16px", height: "16px", accentColor: "#c2410c" }}
            />
            Record / Adjust Credit Note for this bill
          </label>
          {enableLoss && (
            <>
              <div className="op-form-grid" style={{ gap: "10px" }}>
                <label className="op-field">
                  <span>Credit Note Amount (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={lossAmount || ""}
                    onChange={(e) => setLossAmount(Math.max(0, Number(e.target.value)))}
                    placeholder="e.g. 500"
                    required
                  />
                </label>
                <label className="op-field">
                  <span>Credit Note Date</span>
                  <input
                    type="date"
                    value={lossDate}
                    onChange={(e) => setLossDate(e.target.value)}
                    required
                  />
                </label>
              </div>
              <label className="op-field" style={{ margin: 0 }}>
                <span>Credit Note Reason / Note</span>
                <input
                  type="text"
                  value={lossReason}
                  onChange={(e) => setLossReason(e.target.value)}
                  placeholder="e.g. Client underpayment / short-payment settlement"
                />
              </label>
              <small style={{ color: "#742a2a", fontSize: "12px" }}>
                Settlement credit note allowance — deducted from receivable balance and shown on receipts and reports.
              </small>
            </>
          )}
        </div>
        <section className="op-maintenance-calculation">
          <span>Discount</span><input className="op-number-input" type="number" min="0" step="0.01" value={discount || ""} onChange={(event) => setDiscount(Number(event.target.value))} />
          <span>Billing amount {money(total)}</span>
          {activeLoss > 0 && <span style={{ color: "#c2410c", fontWeight: 700 }}>Credit Note −{money(activeLoss)}</span>}
          <span>Supplier cost {money(costTotal)}</span>
          <strong className={total - costTotal < 0 ? "op-loss" : "op-profit"}>Profit of client {money(total - costTotal)}</strong>
          <small>{items.length} item records</small>
        </section>
        <footer>
          <Button secondary onClick={close}>
            Cancel
          </Button>
          <Button type="submit">
            <Check size={17} />
            Save bill
          </Button>
        </footer>
      </form>
    </Modal>
  );
}

function OtherBillPaymentModal({
  bill,
  close,
  save,
}: {
  bill: OtherBill;
  close: () => void;
  save: (
    payment: OtherBill["payments"][number] | null,
    lossOptions?: { lossAmount: number; lossReason?: string; lossDate?: string },
  ) => void;
}) {
  const balance = otherBillBalance(bill);
  const [payAmount, setPayAmount] = useState<number>(balance);
  const remainingUnpaid = Math.max(0, balance - payAmount);
  const [recordLoss, setRecordLoss] = useState(false);
  const [lossAmount, setLossAmount] = useState<number>(remainingUnpaid);
  const [lossReason, setLossReason] = useState("Client underpayment settlement / haircut");
  const [date, setDate] = useState(isoToday());
  const [mode, setMode] = useState<PaymentMode>("Cash");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (payAmount > balance) {
      alert(`Amount cannot exceed the balance of ${money(balance)}.`);
      return;
    }
    const payment =
      payAmount > 0
        ? {
            id: nextId(bill.payments),
            date,
            amount: payAmount,
            mode,
            reference: reference.trim(),
            note: note.trim(),
          }
        : null;

    const lossOpts =
      recordLoss && lossAmount > 0
        ? {
            lossAmount: Math.min(lossAmount, remainingUnpaid),
            lossReason: lossReason.trim(),
            lossDate: date,
          }
        : undefined;

    if (!payment && !lossOpts) return;
    save(payment, lossOpts);
  };

  return (
    <Modal
      title={
        payAmount === 0
          ? `Record Credit Note Settlement · OTH-${String(bill.number).padStart(4, "0")}`
          : `Receive payment · OTH-${String(bill.number).padStart(4, "0")}`
      }
      close={close}
    >
      <form className="op-form" onSubmit={submit}>
        <p className="op-form-note">
          Received so far: <b>{money(otherBillPaid(bill))}</b> · Remaining: <b>{money(balance)}</b>
          {Boolean(bill.lossAmount && bill.lossAmount > 0) && (
            <span> · Previous Credit Note: <b style={{ color: "#c2410c" }}>{money(bill.lossAmount!)}</b></span>
          )}
        </p>
        <div className="op-form-grid">
          <label className="op-field">
            <span>{payAmount > 0 ? "Payment date" : "Date recorded"}</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>
          <label className="op-field">
            <span>Amount received (₹)</span>
            <input
              type="number"
              value={payAmount}
              onChange={(e) => {
                const val = Math.max(0, Number(e.target.value));
                setPayAmount(val);
                const rem = Math.max(0, balance - val);
                if (rem > 0) {
                  setLossAmount(rem);
                  if (val === 0) setRecordLoss(true);
                } else {
                  setRecordLoss(false);
                }
              }}
              min={0}
              max={balance}
              required
            />
          </label>
          <label className="op-field">
            <span>Payment mode</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as PaymentMode)}
              required
            >
              <option>Cash</option>
              <option>Cheque</option>
              <option>UPI</option>
              <option>Bank transfer</option>
              <option>Online</option>
            </select>
          </label>
        </div>
        <label className="op-field">
          <span>Transaction / receipt reference</span>
          <input
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. UTR / Cheque No / Reference"
          />
        </label>
        <label className="op-field">
          <span>Note</span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Final settlement / installment"
          />
        </label>

        {remainingUnpaid > 0 && (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: "8px",
              background: recordLoss ? "#fff5f5" : "#f8faf9",
              border: `1px solid ${recordLoss ? "#fed7d7" : "#e2e8f0"}`,
              display: "grid",
              gap: "8px",
            }}
          >
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                cursor: "pointer",
                fontWeight: 600,
                color: recordLoss ? "#9b2c2c" : "#2d3748",
                fontSize: "13px",
              }}
            >
              <input
                type="checkbox"
                checked={recordLoss}
                onChange={(e) => {
                  setRecordLoss(e.target.checked);
                  if (e.target.checked && (!lossAmount || lossAmount <= 0)) {
                    setLossAmount(remainingUnpaid);
                  }
                }}
                style={{ width: "16px", height: "16px", accentColor: "#c2410c" }}
              />
              Record remaining balance of {money(remainingUnpaid)} as Credit Note (client underpayment settlement / haircut)
            </label>
            <small style={{ color: "#742a2a", margin: "-4px 0 0 24px", fontSize: "12px" }}>
              Credit notes are recorded as settlement discounts without payment mode.
            </small>
            {recordLoss && (
              <div className="op-form-grid" style={{ marginTop: "4px" }}>
                <label className="op-field">
                  <span>Credit Note amount (₹)</span>
                  <input
                    type="number"
                    min={0}
                    max={bill.total}
                    value={lossAmount}
                    onChange={(e) => setLossAmount(Math.max(0, Number(e.target.value)))}
                    required
                  />
                </label>
                <label className="op-field">
                  <span>Credit Note reason / note</span>
                  <input
                    type="text"
                    value={lossReason}
                    onChange={(e) => setLossReason(e.target.value)}
                    placeholder="e.g. Client short-paid remainder"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        <footer>
          <Button secondary onClick={close}>
            Cancel
          </Button>
          <Button type="submit">
            <Check size={17} />
            {payAmount === 0 ? "Save Credit Note" : "Save payment"}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}

function OtherBillPrint({
  bill,
  store,
  close,
  recordLoss,
}: {
  bill: OtherBill;
  store: FleetStore;
  close: () => void;
  recordLoss?: (bill: OtherBill) => void;
}) {
  const balance = otherBillBalance(bill);
  return (
    <div className="invoice-backdrop">
      <div className="invoice-dialog">
        <div className="invoice-toolbar">
          <Button secondary onClick={close}>
            <X size={17} />
            Close
          </Button>
          {recordLoss && (
            <Button
              secondary
              onClick={() => recordLoss(bill)}
              style={{
                color: bill.lossAmount ? "#c2410c" : "#7c2d12",
                borderColor: "#fed7aa",
                background: "#fff7ed",
                fontWeight: 600,
              }}
            >
              <TrendingDown size={17} />
              {bill.lossAmount ? `Credit Note: ${money(bill.lossAmount)}` : "Credit Note"}
            </Button>
          )}
          <Button onClick={() => window.print()}>
            <Printer size={17} />
            Print / PDF
          </Button>
        </div>
        <article className="invoice-sheet op-invoice op-other-bill-print">
          <InvoiceHeader
            title={`${bill.category.toUpperCase()} BILL`}
            company={store.company}
          />
          <section className="invoice-meta">
            <p>
              <b>Bill No:</b> OTH-{String(bill.number).padStart(4, "0")}
            </p>
            <p>
              <b>Bill Date:</b> {fmt(bill.billDate)}
            </p>
            <p className="invoice-bill-to">
              <b>Bill To:</b> {bill.client.firmName}
              <br />
              <span>
                {bill.client.ownerName}
                <br />
                {bill.client.address}
                <br />
                {bill.client.mobile} · {bill.client.email}
              </span>
            </p>
            {bill.subject && (
              <p className="invoice-subject">
                <b>Subject:</b> {bill.subject}
              </p>
            )}
          </section>
          <table className="invoice-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>
                  {bill.category === "Calendar"
                    ? "Months / ads"
                    : bill.category === "Pamphlet"
                      ? "Qty"
                      : "Days / months"}
                </th>
                <th>
                  {bill.category === "Calendar"
                    ? "Rate / ad / month"
                    : bill.category === "Pamphlet"
                      ? "Rate / qty"
                      : "Rate / day or month"}
                </th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {bill.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.description}{bill.category === "Calendar" && item.calendarSize && <><br />{item.calendarSize} calendar</>}{bill.category === "Calendar" && item.months?.length ? <><br />{item.months.map((month) => /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? `${calendarMonthLabel(month)} ${month.slice(0, 4)}` : month).join(", ")}</> : null}{bill.category !== "Pamphlet" && item.fromDate && item.toDate && <><br />{fmt(item.fromDate)} to {fmt(item.toDate)}</>}{item.publishingDate && <><br />{bill.category === "Pamphlet" ? "Distribution" : "Publishing"}: {fmt(item.publishingDate)}</>}</td>
                  <td>{item.quantity}{bill.category === "Calendar" && item.months ? ` / ${item.adCount ?? 1} ads` : ""}</td>
                  <td>{money(item.rate)}</td>
                  <td>{money(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {bill.payments.length > 0 && (
            <table className="invoice-expenses op-payment-history">
              <thead>
                <tr>
                  <th>Payment date</th>
                  <th>Mode</th>
                  <th>Reference</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {bill.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td>{fmt(payment.date)}</td>
                    <td>{payment.mode}</td>
                    <td>{payment.reference || payment.note || "Payment"}</td>
                    <td>{money(payment.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <section className="op-invoice-total">
            <p>
              <span>Total</span>
              <b>{money(bill.total)}</b>
            </p>
            <p>
              <span>Received</span>
              <b>−{money(otherBillPaid(bill))}</b>
            </p>
            {bill.lossAmount ? (
              <p style={{ color: "#c2410c" }}>
                <span>Credit Note ({bill.lossReason || "Settlement"})</span>
                <b>−{money(bill.lossAmount)}</b>
              </p>
            ) : null}
            <p>
              <span>Outstanding</span>
              <strong>{money(balance)}</strong>
            </p>
          </section>
          <footer className="invoice-footer">
            <div>
              <p>
                <b>Payment Status:</b>{" "}
                {balance === 0
                  ? (bill.lossAmount ? "Settled (Fully Paid with Credit Note)" : "Fully Paid")
                  : "Partial Payment"}
              </p>
              <h3>Bank details for RTGS / NEFT</h3>
              <p>
                <b>Account:</b> {store.company.accountName}
              </p>
              <p>
                <b>Bank:</b> {store.company.bankName}
              </p>
              <p>
                <b>Branch Name:</b> {store.company.branch}
              </p>
              <p>
                <b>A/C No:</b> {store.company.accountNumber}
              </p>
              <p>
                <b>IFSC:</b> {store.company.ifsc}
              </p>
              {store.company.pan && (
                <p>
                  <b>PAN No:</b> {store.company.pan}
                </p>
              )}
            </div>
            <div className="invoice-signature">
              <Image
                className="invoice-signature-mark"
                src="/sign.png"
                alt="Proprietor signature"
                width={700}
                height={278}
              />
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}

function OtherBillClientLedger({
  store,
  clientId,
  close,
  printBill,
  recordLoss,
}: {
  store: FleetStore;
  clientId: number;
  close: () => void;
  printBill: (bill: OtherBill) => void;
  recordLoss?: (bill: OtherBill) => void;
}) {
  const client = store.clients.find((item) => item.id === clientId),
    bills = store.otherBills
      .filter((bill) => bill.clientId === clientId)
      .sort((left, right) => right.billDate.localeCompare(left.billDate));
  if (!client) return null;
  const billed = bills.reduce((sum, bill) => sum + bill.total, 0),
    cost = bills.reduce((sum, bill) => sum + otherBillCost(bill), 0),
    profit = billed - cost,
    received = bills.reduce((sum, bill) => sum + otherBillPaid(bill), 0),
    loss = bills.reduce((sum, bill) => sum + billLoss(bill), 0),
    balance = bills.reduce((sum, bill) => sum + otherBillBalance(bill), 0);
  const records = bills
    .flatMap((bill) => [
      {
        key: `bill-${bill.id}`,
        date: bill.billDate,
        type: `${bill.category} bill`,
        detail: `OTH-${String(bill.number).padStart(4, "0")} · ${bill.items.length} items · Cost ${money(otherBillCost(bill))} · Profit ${money(otherBillProfit(bill))}`,
        amount: bill.total,
        isLoss: false,
        bill,
      },
      ...bill.payments.map((payment) => ({
        key: `payment-${bill.id}-${payment.id}`,
        date: payment.date,
        type: "Payment received",
        detail: `OTH-${String(bill.number).padStart(4, "0")} · ${payment.mode} · ${payment.reference || payment.note || "No reference"}`,
        amount: -payment.amount,
        isLoss: false,
        bill: null,
      })),
      ...(bill.lossAmount ? [{
        key: `loss-${bill.id}`,
        date: bill.lossDate || bill.billDate,
        type: `Credit Note (OTH-${String(bill.number).padStart(4, "0")})`,
        detail: `${bill.lossReason || "Settlement haircut"} · Settlement credit note`,
        amount: -bill.lossAmount,
        isLoss: true,
        bill,
      }] : []),
    ])
    .sort((left, right) => right.date.localeCompare(left.date));
  return (
    <Modal title={`${client.firmName} · client ledger`} close={close}>
      <div className="op-client-ledger">
        <section className="op-ledger-profile">
          <div>
            <b>{client.firmName}</b>
            <span>
              {client.ownerName || "No concerned person"} · {client.mobile}
            </span>
            <small>Paper and calendar bill ledger</small>
          </div>
        </section>
        <section className="op-ledger-totals">
          <p>
            <span>Total billed</span>
            <b>{money(billed)}</b>
          </p>
          <p>
            <span>Supplier cost</span>
            <b>{money(cost)}</b>
          </p>
          <p>
            <span>Profit</span>
            <b className={profit < 0 ? "op-loss" : "op-profit"}>{money(profit)}</b>
          </p>
          <p>
            <span>Total received</span>
            <b>{money(received)}</b>
          </p>
          {loss > 0 && (
            <p>
              <span>Total Credit Notes</span>
              <strong style={{ color: "#c2410c" }}>{money(loss)}</strong>
            </p>
          )}
          <p>
            <span>Outstanding</span>
            <strong>{money(balance)}</strong>
          </p>
          <p>
            <span>Bills</span>
            <b>{bills.length}</b>
          </p>
        </section>
        <div className="op-section-title">
          <h2>Complete activity history</h2>
        </div>
        {records.length ? (
          <section className="op-ledger-list">
            {records.map((record) => (
              <article key={record.key}>
                <time>{fmt(record.date)}</time>
                <div>
                  <b>{record.type}</b>
                  <small>{record.detail}</small>
                </div>
                <Status
                  style={
                    record.isLoss
                      ? {
                          background: "#ffedd5",
                          color: "#c2410c",
                          borderColor: "#fed7aa",
                          fontWeight: 700,
                        }
                      : undefined
                  }
                >
                  {record.isLoss ? "Credit Note" : record.amount < 0 ? "Received" : "Billed"}
                </Status>
                <strong
                  className={record.amount < 0 ? `credit${record.isLoss ? " loss" : ""}` : ""}
                  style={record.isLoss ? { color: "#c2410c", fontWeight: 700 } : undefined}
                >
                  {record.amount < 0 ? "−" : ""}
                  {money(Math.abs(record.amount))}
                  {record.isLoss && " (Credit Note)"}
                </strong>
                {record.bill && (
                  <span className="op-ledger-row-actions">
                    {recordLoss && (
                      <button
                        title="Record / edit Credit Note"
                        onClick={() => recordLoss(record.bill!)}
                        style={{ color: record.bill.lossAmount ? "#c2410c" : "#7c2d12" }}
                      >
                        <TrendingDown size={15} />
                      </button>
                    )}
                    <button
                      title="Print bill"
                      onClick={() => printBill(record.bill!)}
                    >
                      <Printer size={16} />
                    </button>
                  </span>
                )}
              </article>
            ))}
          </section>
        ) : (
          <div className="op-empty-state">
            <ReceiptText />
            <h2>No other bill records</h2>
          </div>
        )}
        <footer>
          <Button secondary onClick={close}>
            Close
          </Button>
        </footer>
      </div>
    </Modal>
  );
}

export function OtherBillsView({
  store,
  setStore,
  notify,
}: {
  store: FleetStore;
  setStore: React.Dispatch<React.SetStateAction<FleetStore>>;
  notify: (message: string) => void;
}) {
  const [editingBill, setEditingBill] = useState<
      OtherBill | null | undefined
    >(undefined),
    [paymentBill, setPaymentBill] = useState<OtherBill | null>(null),
    [printBill, setPrintBill] = useState<OtherBill | null>(null),
    [lossBill, setLossBill] = useState<OtherBill | null>(null),
    [search, setSearch] = useState(""),
    [categoryFilter, setCategoryFilter] = useState<"All" | OtherBillCategory>("All"),
    [statusFilter, setStatusFilter] = useState<"All" | "Pending" | "Paid">("All");

  const billed = store.otherBills.reduce((sum, bill) => sum + bill.total, 0),
    totalCost = store.otherBills.reduce(
      (sum, bill) => sum + otherBillCost(bill),
      0,
    ),
    totalProfit = billed - totalCost,
    totalCreditNotes = store.otherBills.reduce(
      (sum, bill) => sum + billLoss(bill),
      0,
    ),
    received = store.otherBills.reduce(
      (sum, bill) => sum + otherBillPaid(bill),
      0,
    ),
    balance = store.otherBills.reduce(
      (sum, bill) => sum + otherBillBalance(bill),
      0,
    );

  const saveBill = (saved: OtherBill) => {
    setStore((current) => ({
      ...current,
      otherBills: current.otherBills.some((bill) => bill.id === saved.id)
        ? current.otherBills.map((bill) =>
            bill.id === saved.id ? saved : bill,
          )
        : [...current.otherBills, saved],
      nextOtherBillNumber: current.otherBills.some(
        (bill) => bill.id === saved.id,
      )
        ? current.nextOtherBillNumber
        : saved.number + 1,
    }));
    setEditingBill(undefined);
    setPrintBill(saved);
    notify("Other bill saved");
  };

  const normalizedSearch = search.trim().toLowerCase();
  const filteredBills = [...store.otherBills]
    .sort((left, right) => right.billDate.localeCompare(left.billDate))
    .filter((bill) => {
      const billNoStr = `oth-${String(bill.number).padStart(4, "0")} ${bill.number}`.toLowerCase();
      const clientStr = `${bill.client.firmName} ${bill.client.ownerName ?? ""} ${bill.client.mobile}`.toLowerCase();
      const itemsStr = bill.items
        .map((it) => `${it.description}`)
        .join(" ")
        .toLowerCase();
      const subjectStr = (bill.subject ?? "").toLowerCase();
      const categoryStr = bill.category.toLowerCase();

      const matchesSearch =
        !normalizedSearch ||
        billNoStr.includes(normalizedSearch) ||
        clientStr.includes(normalizedSearch) ||
        itemsStr.includes(normalizedSearch) ||
        subjectStr.includes(normalizedSearch) ||
        categoryStr.includes(normalizedSearch);

      if (!matchesSearch) return false;
      if (categoryFilter !== "All" && bill.category !== categoryFilter) return false;
      if (statusFilter === "Pending" && otherBillBalance(bill) === 0) return false;
      if (statusFilter === "Paid" && otherBillBalance(bill) > 0) return false;

      return true;
    });

  const pendingCount = store.otherBills.filter((bill) => otherBillBalance(bill) > 0).length;
  const paidCount = store.otherBills.filter((bill) => otherBillBalance(bill) === 0).length;

  return (
    <>
      <PageHead
        title="Paper & calendar bills"
        detail="Create bills, record payments, and maintain separate balances"
        action="New bill"
        onAction={() => setEditingBill(null)}
      />
      <section className="op-metrics">
        <Metric
          label="Total billed"
          value={money(billed)}
          detail={`${store.otherBills.length} paper and calendar bills`}
          icon={FileText}
        />
        <Metric
          label="Estimated profit"
          value={money(totalProfit)}
          detail={`Supplier cost: ${money(totalCost)}`}
          icon={CircleDollarSign}
        />
        <Metric
          label="Received"
          value={money(received)}
          detail="All recorded payments"
          icon={Check}
        />
        {totalCreditNotes > 0 && (
          <Metric
            label="Credit Notes"
            value={money(totalCreditNotes)}
            detail="Settlement deductions / loss"
            icon={TrendingDown}
          />
        )}
        <Metric
          label="Outstanding"
          value={money(balance)}
          detail={`${pendingCount} unpaid bills`}
          icon={WalletCards}
        />
      </section>

      <div className="op-toolbar" style={{ flexWrap: "wrap", gap: "10px" }}>
        <label className="op-search" style={{ flex: "1 1 260px" }}>
          <Search size={16} />
          <input
            placeholder="Search by client, mobile, bill no. (OTH-...), or item..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>

        <div className="op-salary-tabs">
          <button
            type="button"
            className={categoryFilter === "All" ? "active" : ""}
            onClick={() => setCategoryFilter("All")}
          >
            All Categories
          </button>
          <button
            type="button"
            className={categoryFilter === "Paper" ? "active" : ""}
            onClick={() => setCategoryFilter("Paper")}
          >
            Paper
          </button>
          <button
            type="button"
            className={categoryFilter === "Calendar" ? "active" : ""}
            onClick={() => setCategoryFilter("Calendar")}
          >
            Calendar
          </button>
          <button
            type="button"
            className={categoryFilter === "Pamphlet" ? "active" : ""}
            onClick={() => setCategoryFilter("Pamphlet")}
          >
            Pamphlet
          </button>
          <button
            type="button"
            className={categoryFilter === "Other" ? "active" : ""}
            onClick={() => setCategoryFilter("Other")}
          >
            Other
          </button>
        </div>

        <div className="op-salary-tabs">
          <button
            type="button"
            className={statusFilter === "All" ? "active" : ""}
            onClick={() => setStatusFilter("All")}
          >
            All ({store.otherBills.length})
          </button>
          <button
            type="button"
            className={statusFilter === "Pending" ? "active" : ""}
            onClick={() => setStatusFilter("Pending")}
          >
            Pending ({pendingCount})
          </button>
          <button
            type="button"
            className={statusFilter === "Paid" ? "active" : ""}
            onClick={() => setStatusFilter("Paid")}
          >
            Paid ({paidCount})
          </button>
        </div>
      </div>

      {filteredBills.length ? (
        <Table
          headers={[
            "Bill",
            "Date",
            "Client",
            "Category",
            "Items",
            "Billed",
            "Cost",
            "Profit",
            "Received",
            "Balance",
            "Actions",
          ]}
        >
          {filteredBills.map((bill) => {
            const cost = otherBillCost(bill);
            const profit = bill.total - cost;
            return (
              <Row key={bill.id}>
                <b>OTH-{String(bill.number).padStart(4, "0")}</b>
                <span>{fmt(bill.billDate)}</span>
                <b>
                  {bill.client.firmName}
                  <small>{bill.client.mobile}</small>
                </b>
                <Status>{bill.category}</Status>
                <span>{bill.items.length} items</span>
                <strong>{money(bill.total)}</strong>
                <span>{money(cost)}</span>
                <strong className={profit < 0 ? "op-loss" : "op-profit"}>
                  {money(profit)}
                </strong>
                <span>
                  {money(otherBillPaid(bill))}
                  {bill.lossAmount ? (
                    <div style={{ color: "#c2410c", fontSize: "11px", fontWeight: 700 }}>
                      Credit Note: {money(bill.lossAmount)}
                    </div>
                  ) : null}
                </span>
                <strong>{money(otherBillBalance(bill))}</strong>
                <span className="op-actions">
                  {otherBillBalance(bill) > 0 && (
                    <button
                      title="Receive payment"
                      onClick={() => setPaymentBill(bill)}
                    >
                      <Banknote size={16} />
                    </button>
                  )}
                  <button
                    title={bill.lossAmount ? "Edit Credit Note" : "Record Credit Note"}
                    onClick={() => setLossBill(bill)}
                    style={{ color: bill.lossAmount ? "#c2410c" : "#7c2d12" }}
                  >
                    <TrendingDown size={15} />
                  </button>
                  <button title="Print bill" onClick={() => setPrintBill(bill)}>
                    <Printer size={16} />
                  </button>
                  <button
                    title="Edit bill"
                    onClick={() => setEditingBill(bill)}
                  >
                    <FileText size={16} />
                  </button>
                  <button
                    className="delete"
                    title="Delete bill"
                    onClick={() => {
                      if (
                        !window.confirm(
                          "Delete this other bill and its payments?",
                        )
                      )
                        return;
                      setStore((current) => ({
                        ...current,
                        otherBills: current.otherBills.filter(
                          (item) => item.id !== bill.id,
                        ),
                      }));
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </span>
              </Row>
            );
          })}
        </Table>
      ) : (
        <div className="op-empty-state">
          <FileText />
          <h2>
            {store.otherBills.length
              ? "No matching bills found"
              : "No paper or calendar bills"}
          </h2>
          <p>
            {store.otherBills.length
              ? "Try adjusting your search terms or filters."
              : "Create a bill from a client profile to begin this separate ledger."}
          </p>
        </div>
      )}
      {editingBill !== undefined && (
        <OtherBillForm
          store={store}
          bill={editingBill}
          close={() => setEditingBill(undefined)}
          save={saveBill}
        />
      )}{" "}
      {paymentBill && (
        <OtherBillPaymentModal
          bill={paymentBill}
          close={() => setPaymentBill(null)}
          save={(payment, lossOpts) => {
            setStore((current) => ({
              ...current,
              otherBills: current.otherBills.map((bill) => {
                if (bill.id !== paymentBill.id) return bill;
                const nextPayments = payment ? [...bill.payments, payment] : bill.payments;
                const nextLossAmount = lossOpts ? lossOpts.lossAmount : bill.lossAmount;
                const nextLossReason = lossOpts ? lossOpts.lossReason : bill.lossReason;
                const nextLossDate = lossOpts ? (lossOpts.lossDate as any) : bill.lossDate;
                const updated: OtherBill = {
                  ...bill,
                  payments: nextPayments,
                  lossAmount: nextLossAmount,
                  lossReason: nextLossReason,
                  lossDate: nextLossDate,
                };
                return {
                  ...updated,
                  status: otherBillBalance(updated) <= 0 ? "Paid" : "Pending",
                };
              }),
            }));
            setPaymentBill(null);
            notify(
              payment && lossOpts
                ? "Other bill payment and Credit Note recorded"
                : lossOpts
                  ? "Credit Note recorded"
                  : "Other bill payment recorded",
            );
          }}
        />
      )}{" "}
      {printBill && (
        <OtherBillPrint
          bill={printBill}
          store={store}
          close={() => setPrintBill(null)}
          recordLoss={(b) => setLossBill(b)}
        />
      )}
      {lossBill && (
        <RecordLossModal
          bill={lossBill}
          close={() => setLossBill(null)}
          save={(lossAmount, lossReason, lossDate) => {
            setStore((current) => ({
              ...current,
              otherBills: current.otherBills.map((bill) => {
                if (bill.id !== lossBill.id) return bill;
                let nextPayments = bill.payments;
                const paid = otherBillPaid(bill);
                if (paid + lossAmount > bill.total && bill.total >= lossAmount) {
                  const targetPaid = bill.total - lossAmount;
                  let accum = 0;
                  nextPayments = [];
                  for (const p of bill.payments) {
                    if (accum + p.amount <= targetPaid) {
                      nextPayments.push(p);
                      accum += p.amount;
                    } else if (accum < targetPaid) {
                      nextPayments.push({ ...p, amount: targetPaid - accum });
                      accum = targetPaid;
                    }
                  }
                }
                const updated: OtherBill = {
                  ...bill,
                  payments: nextPayments,
                  lossAmount: lossAmount > 0 ? lossAmount : undefined,
                  lossReason: lossAmount > 0 ? lossReason : undefined,
                  lossDate: lossAmount > 0 ? (lossDate as any) : undefined,
                };
                return {
                  ...updated,
                  status: otherBillBalance(updated) <= 0 ? "Paid" : "Pending",
                };
              }),
            }));
            setLossBill(null);
            notify("Credit Note updated");
          }}
        />
      )}
    </>
  );
}

export function OtherBillLedgersView({
  store,
  setStore,
  notify,
}: {
  store: FleetStore;
  setStore?: React.Dispatch<React.SetStateAction<FleetStore>>;
  notify?: (message: string) => void;
}) {
  const [clientId, setClientId] = useState<number | null>(null),
    [printBill, setPrintBill] = useState<OtherBill | null>(null),
    [lossBill, setLossBill] = useState<OtherBill | null>(null),
    [search, setSearch] = useState("");
  const clients = store.clients
    .filter((client) =>
      store.otherBills.some((bill) => bill.clientId === client.id),
    )
    .filter((client) =>
      `${client.firmName} ${client.ownerName} ${client.mobile}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    );
  if (printBill)
    return (
      <OtherBillPrint
        bill={printBill}
        store={store}
        close={() => setPrintBill(null)}
        recordLoss={setStore ? (b) => setLossBill(b) : undefined}
      />
    );
  return (
    <>
      <PageHead
        title="Other bill ledger"
        detail="Paper and calendar billing, receipts, and outstanding by client"
      />
      <div className="op-toolbar">
        <label className="op-search">
          <Search />
          <input
            placeholder="Search client name or phone"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <p>{clients.length} client ledgers</p>
      </div>
      {clients.length ? (
        <Table
          headers={[
            "Client",
            "Contact",
            "Paper bills",
            "Calendar bills",
            "Pamphlet bills",
            "Total billed",
            "Supplier cost",
            "Profit",
            "Received",
            "Outstanding",
            "",
          ]}
        >
          {clients.map((client) => {
            const bills = store.otherBills.filter(
                (bill) => bill.clientId === client.id,
              ),
              billed = bills.reduce((sum, bill) => sum + bill.total, 0),
              cost = bills.reduce((sum, bill) => sum + otherBillCost(bill), 0),
              profit = billed - cost,
              received = bills.reduce(
                (sum, bill) => sum + otherBillPaid(bill),
                0,
              ),
              loss = bills.reduce((sum, bill) => sum + billLoss(bill), 0),
              balance = bills.reduce((sum, bill) => sum + otherBillBalance(bill), 0);
            return (
              <Row key={client.id}>
                <b>
                  {client.firmName}
                  <small>{client.ownerName}</small>
                </b>
                <span>{client.mobile || "No phone"}</span>
                <span>
                  {bills.filter((bill) => bill.category === "Paper").length}
                </span>
                <span>
                  {bills.filter((bill) => bill.category === "Calendar").length}
                </span>
                <span>
                  {bills.filter((bill) => bill.category === "Pamphlet").length}
                </span>
                <strong>{money(billed)}</strong>
                <span>{money(cost)}</span>
                <strong className={profit < 0 ? "op-loss" : "op-profit"}>
                  {money(profit)}
                </strong>
                <span>
                  {money(received)}
                  {loss > 0 && (
                    <div style={{ color: "#c2410c", fontSize: "11px", fontWeight: 700 }}>
                      Credit Note: {money(loss)}
                    </div>
                  )}
                </span>
                <strong>{money(balance)}</strong>
                <Button secondary onClick={() => setClientId(client.id)}>
                  <ReceiptText size={16} />
                  Open ledger
                </Button>
              </Row>
            );
          })}
        </Table>
      ) : (
        <div className="op-empty-state">
          <ReceiptText />
          <h2>No other bill ledgers</h2>
          <p>
            Clients appear after their first Paper or Calendar bill is saved.
          </p>
        </div>
      )}
      {clientId && (
        <OtherBillClientLedger
          store={store}
          clientId={clientId}
          close={() => setClientId(null)}
          printBill={(bill) => setPrintBill(bill)}
          recordLoss={setStore ? (b) => setLossBill(b) : undefined}
        />
      )}
      {lossBill && setStore && (
        <RecordLossModal
          bill={lossBill}
          close={() => setLossBill(null)}
          save={(lossAmount, lossReason, lossDate) => {
            setStore((current) => ({
              ...current,
              otherBills: current.otherBills.map((bill) => {
                if (bill.id !== lossBill.id) return bill;
                let nextPayments = bill.payments;
                const paid = otherBillPaid(bill);
                if (paid + lossAmount > bill.total && bill.total >= lossAmount) {
                  const targetPaid = bill.total - lossAmount;
                  let accum = 0;
                  nextPayments = [];
                  for (const p of bill.payments) {
                    if (accum + p.amount <= targetPaid) {
                      nextPayments.push(p);
                      accum += p.amount;
                    } else if (accum < targetPaid) {
                      nextPayments.push({ ...p, amount: targetPaid - accum });
                      accum = targetPaid;
                    }
                  }
                }
                const updated: OtherBill = {
                  ...bill,
                  payments: nextPayments,
                  lossAmount: lossAmount > 0 ? lossAmount : undefined,
                  lossReason: lossAmount > 0 ? lossReason : undefined,
                  lossDate: lossAmount > 0 ? (lossDate as any) : undefined,
                };
                return {
                  ...updated,
                  status: otherBillBalance(updated) <= 0 ? "Paid" : "Pending",
                };
              }),
            }));
            setLossBill(null);
            notify?.("Credit Note updated");
          }}
        />
      )}
    </>
  );
}

