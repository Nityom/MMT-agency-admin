import {
  Banknote, Check, ChevronDown, Pencil, Plus, Printer, ReceiptText, Search, Trash2, UserRound, WalletCards, X
} from "lucide-react";
import Image from "next/image";
import React, { FormEvent, useState } from "react";
import { BusinessExpenseCategory, FleetStore, PaymentMode } from "./fleet-domain";
import { Button, FormField, FormSelect, MaintenancePaymentReceiptModal, Modal } from "./operations-components";
import { InvoiceHeader } from "./invoice-header";
import { MaintenanceEntryForm } from "./operations-forms";
import { Metric, PageHead } from "./operations-reports";
import {
  amount, expenseClientBilling, expenseProfit, fmt, input, isoToday, maintenanceWorkCategories, money, nextId, supplierBalance, supplierPaid
} from "./operations-utils";

export { MaintenancePaymentReceiptModal };

export function SupplierPaymentModal({ expense, close, save }: { expense: FleetStore["businessExpenses"][number]; close: () => void; save: (date: string, paidAmount: number, mode: PaymentMode, reference: string, note: string) => void }) {
  const balance = supplierBalance(expense);
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget), paidAmount = amount(data, "amount"), mode = (input(data, "mode") as PaymentMode) || "Cash"; if (paidAmount > balance) { const field = event.currentTarget.elements.namedItem("amount") as HTMLInputElement; field.setCustomValidity(`Amount cannot exceed the balance of ${money(balance)}.`); field.reportValidity(); return; } save(input(data, "date"), paidAmount, mode, input(data, "reference"), input(data, "note")); };
  return <Modal title={`Supplier installment · ${expense.paidTo}`} close={close}><form className="op-form" onSubmit={submit}><p className="op-form-note">Account: {expense.category} · Bill: {money(expense.amount)} · Paid: {money(supplierPaid(expense))} · Balance: {money(balance)}</p><div className="op-form-grid"><FormField label="Payment date" name="date" type="date" defaultValue={isoToday()} required/><label className="op-field"><span>Installment amount</span><input name="amount" type="number" min={0.01} step="any" required /></label></div><div className="op-form-grid"><FormSelect label="Payment mode" name="mode" defaultValue="Cash" options={[{ value: "Cash", label: "Cash" }, { value: "UPI", label: "UPI" }, { value: "Bank transfer", label: "Bank transfer" }, { value: "Cheque", label: "Cheque" }, { value: "Online", label: "Online" }]} required/><FormField label="Transaction / receipt reference" name="reference"/></div><FormField label="Note" name="note"/><footer><Button secondary onClick={close}>Cancel</Button><Button type="submit"><Check size={17}/>Save installment</Button></footer></form></Modal>;
}

function SupplierBulkPaymentModal({ supplierName, balance, close, save }: { supplierName: string; balance: number; close: () => void; save: (date: string, paymentAmount: number, mode: PaymentMode, reference: string, note: string) => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); save(input(data, "date"), amount(data, "amount"), (input(data, "mode") as PaymentMode) || "Cash", input(data, "reference"), input(data, "note")); };
  return <Modal title={`Bulk payment · ${supplierName}`} close={close}><form className="op-form" onSubmit={submit}><p className="op-form-note">Current balance: <b>{money(balance)}</b>. A negative balance is advance credit available with this supplier.</p><div className="op-form-grid"><FormField label="Payment date" name="date" type="date" defaultValue={isoToday()} required/><label className="op-field"><span>Amount paid</span><input name="amount" type="number" min={0.01} step="any" required /></label></div><div className="op-form-grid"><FormSelect label="Payment mode" name="mode" defaultValue="Cash" options={[{ value: "Cash", label: "Cash" }, { value: "UPI", label: "UPI" }, { value: "Bank transfer", label: "Bank transfer" }, { value: "Cheque", label: "Cheque" }, { value: "Online", label: "Online" }]} required/><FormField label="Transaction reference" name="reference"/></div><FormField label="Note" name="note"/><footer><Button secondary onClick={close}>Cancel</Button><Button type="submit"><Banknote size={17}/>Save bulk payment</Button></footer></form></Modal>;
}

export function MaintenanceLedgerView({ store, setStore, notify, remove }: { store: FleetStore; setStore: React.Dispatch<React.SetStateAction<FleetStore>>; notify: (message: string) => void; remove: (collection: "employees" | "vehicles" | "clients" | "businessExpenses", id: number) => void }) {
  const [search, setSearch] = useState("");
  const [entryOpen, setEntryOpen] = useState(false);
  const [paymentExpense, setPaymentExpense] = useState<FleetStore["businessExpenses"][number] | null>(null);
  const [receiptModal, setReceiptModal] = useState<{ paidTo: string; description?: string; category?: string; payment: { id?: number; date: string; amount: number; mode?: PaymentMode; reference?: string; note?: string } } | null>(null);
  const categories = new Set<BusinessExpenseCategory>(maintenanceWorkCategories);
  const normalizedSearch = search.trim().toLowerCase();
  const allRecords = store.businessExpenses.filter((expense) => categories.has(expense.category));
  const records = allRecords.filter((expense) => !normalizedSearch || `${expense.paidTo} ${expense.description} ${expense.clientName ?? ""} ${expense.reference}`.toLowerCase().includes(normalizedSearch)).sort((left, right) => right.date.localeCompare(left.date));
  const billed = records.reduce((sum, expense) => sum + expense.amount, 0);
  const paid = records.reduce((sum, expense) => sum + supplierPaid(expense), 0);
  const balance = records.reduce((sum, expense) => sum + supplierBalance(expense), 0);
  return <><PageHead title="Maintenance payment ledger" detail="Search suppliers and retain every maintenance payment" action="Add maintenance work" onAction={() => setEntryOpen(true)}/><div className="op-toolbar"><label className="op-search"><Search/><input placeholder="Search by supplier name" value={search} onChange={(event) => setSearch(event.target.value)}/></label><p>Showing {records.length} of {allRecords.length} records</p></div><section className="op-metrics three"><Metric label="Supplier bills" value={money(billed)} detail="For the displayed records" icon={ReceiptText}/><Metric label="Paid" value={money(paid)} detail="Opening and installment payments" icon={Check}/><Metric label="Balance" value={money(balance)} detail="Still payable" icon={WalletCards}/></section><section className="op-account-ledger">{records.length ? records.map((expense) => <article className="op-account-entry" key={expense.id}><header><div><b>{expense.paidTo || "Supplier not specified"}</b><span>{expense.category === "Printing" ? "Banner printing" : expense.category} · {expense.clientName || "Internal work"} · {fmt(expense.date)}</span></div><div><b>{money(expense.amount)} bill</b><strong>{money(supplierBalance(expense))} balance</strong></div></header><p>{expense.description}{expense.reference ? ` · ${expense.reference}` : ""}</p><div className="op-installment-list">{expense.paidAmount && expense.paidAmount > 0 ? <span><b>{fmt(expense.paidDate ?? expense.date)}</b>Opening payment<strong>{money(expense.paidAmount)}</strong><button className="op-icon" title="Print receipt" style={{ marginLeft: "8px" }} onClick={() => setReceiptModal({ paidTo: expense.paidTo || "Supplier", description: expense.description, category: expense.category, payment: { date: expense.paidDate ?? expense.date, amount: expense.paidAmount!, mode: "Cash" } })}><Printer size={14}/></button></span> : null}{(expense.payments ?? []).map((payment) => <span key={payment.id}><b>{fmt(payment.date)}</b>{payment.mode ? `${payment.mode} · ` : ""}{payment.reference || payment.note || "Installment"}<strong>{money(payment.amount)}</strong><button className="op-icon" title="Print receipt" style={{ marginLeft: "8px" }} onClick={() => setReceiptModal({ paidTo: expense.paidTo || "Supplier", description: expense.description, category: expense.category, payment })}><Printer size={14}/></button></span>)}</div><footer className="op-maintenance-actions">{supplierBalance(expense) > 0 && <Button secondary onClick={() => setPaymentExpense(expense)}><Banknote size={16}/>Add payment</Button>}<button className="op-icon" title="Delete record" onClick={() => remove("businessExpenses", expense.id)}><Trash2 size={16}/></button></footer></article>) : <div className="op-empty-state"><ReceiptText/><h2>No maintenance payments found</h2><p>{normalizedSearch ? "Try another supplier name." : "Add maintenance work to start the payment ledger."}</p></div>}</section>{entryOpen && <MaintenanceEntryForm store={store} close={() => setEntryOpen(false)} save={(expense) => { setStore((current) => ({ ...current, businessExpenses: [...current.businessExpenses, expense] })); setEntryOpen(false); notify("Maintenance record saved"); }} saveMany={(expenses) => { setStore((current) => { const baseId = nextId(current.businessExpenses); return { ...current, businessExpenses: [...current.businessExpenses, ...expenses.map((item, idx) => ({ ...item, id: baseId + idx }))] }; }); setEntryOpen(false); notify(expenses.length > 1 ? `${expenses.length} maintenance records saved` : "Maintenance record saved"); }}/>} {paymentExpense && <SupplierPaymentModal expense={paymentExpense} close={() => setPaymentExpense(null)} save={(date, paidAmount, mode, reference, note) => { setStore((current) => ({ ...current, businessExpenses: current.businessExpenses.map((expense) => expense.id === paymentExpense.id ? { ...expense, payments: [...(expense.payments ?? []), { id: nextId(expense.payments ?? []), date, amount: paidAmount, mode, reference, note }] } : expense) })); setPaymentExpense(null); notify("Maintenance payment recorded"); }}/>} {receiptModal && <MaintenancePaymentReceiptModal store={store} paidTo={receiptModal.paidTo} description={receiptModal.description} category={receiptModal.category} payment={receiptModal.payment} close={() => setReceiptModal(null)} />}</>;
}

function SupplierProfileForm({
  initialData,
  close,
  save,
}: {
  initialData?: { name: string; phone?: string; address?: string };
  close: () => void;
  save: (name: string, phone?: string, address?: string) => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save(input(data, "name"), input(data, "phone") || undefined, input(data, "address") || undefined);
  };
  return (
    <Modal title={initialData ? `Edit supplier profile · ${initialData.name}` : "Add supplier profile"} close={close}>
      <form className="op-form" onSubmit={submit}>
        <FormField label="Supplier name" name="name" defaultValue={initialData?.name} placeholder="e.g. Om Graphics / Ramesh" required autoFocus />
        <div className="op-form-grid">
          <FormField label="Phone number" name="phone" defaultValue={initialData?.phone} placeholder="e.g. 9876543210" />
          <FormField label="Address / Location" name="address" defaultValue={initialData?.address} placeholder="e.g. Wardha, Maharashtra" />
        </div>
        <footer>
          <Button secondary onClick={close}>Cancel</Button>
          <Button type="submit"><Check size={17} />{initialData ? "Save changes" : "Create profile"}</Button>
        </footer>
      </form>
    </Modal>
  );
}

export function SupplierProfilesView({ store, setStore, notify, remove }: { store: FleetStore; setStore: React.Dispatch<React.SetStateAction<FleetStore>>; notify: (message: string) => void; remove: (collection: "employees" | "vehicles" | "clients" | "businessExpenses", id: number) => void }) {
  const [search, setSearch] = useState("");
  const [entryOpen, setEntryOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<{ name: string; phone?: string; address?: string } | null>(null);
  const [paymentSupplier, setPaymentSupplier] = useState<string | null>(null);
  const [receiptModal, setReceiptModal] = useState<{ paidTo: string; description?: string; category?: string; payment: { id?: number; date: string; amount: number; mode?: PaymentMode; reference?: string; note?: string } } | null>(null);
  const categories = new Set<BusinessExpenseCategory>(maintenanceWorkCategories);
  const allRecords = store.businessExpenses.filter((expense) => categories.has(expense.category));
  const normalizedSearch = search.trim().toLowerCase();
  const supplierNames = Array.from(new Map([...(store.suppliers ?? []).map((supplier) => supplier.name), ...allRecords.map((expense) => expense.paidTo.trim())].filter(Boolean).map((supplierName) => [supplierName.toLowerCase(), supplierName])).values());
  const profiles = supplierNames.map((supplierName) => {
    const supplierInfo = (store.suppliers ?? []).find((s) => s.name.trim().toLowerCase() === supplierName.toLowerCase());
    const records = allRecords.filter((expense) => expense.paidTo.trim().toLowerCase() === supplierName.toLowerCase()).sort((left, right) => right.date.localeCompare(left.date));
    const bulkPayments = (store.supplierPayments ?? []).filter((payment) => payment.supplierName.trim().toLowerCase() === supplierName.toLowerCase()).sort((left, right) => right.date.localeCompare(left.date));
    const charges = records.reduce((sum, expense) => sum + expense.amount, 0);
    const previousPayments = records.reduce((sum, expense) => sum + (expense.paidAmount ?? 0) + (expense.payments ?? []).reduce((paymentSum, payment) => paymentSum + payment.amount, 0), 0);
    const paid = previousPayments + bulkPayments.reduce((sum, payment) => sum + payment.amount, 0);
    const clientBilling = records.reduce((sum, expense) => sum + expenseClientBilling(expense), 0);
    return { supplierName, phone: supplierInfo?.phone, address: supplierInfo?.address, records, bulkPayments, charges, paid, clientBilling, profit: clientBilling - charges, balance: charges - paid };
  }).filter((profile) => !normalizedSearch || `${profile.supplierName} ${profile.phone ?? ""} ${profile.address ?? ""} ${profile.records.map((record) => `${record.description} ${record.clientName ?? ""}`).join(" ")}`.toLowerCase().includes(normalizedSearch)).sort((left, right) => left.supplierName.localeCompare(right.supplierName));
  const totalCharges = profiles.reduce((sum, profile) => sum + profile.charges, 0);
  const totalPaid = profiles.reduce((sum, profile) => sum + profile.paid, 0);
  const selectedProfile = profiles.find((profile) => profile.supplierName === paymentSupplier);
  const deleteSupplierProfile = (supplierName: string) => {
    if (!window.confirm(`Delete supplier profile "${supplierName}"? This will remove the supplier profile and its bulk payments.`)) return;
    setStore((current) => ({
      ...current,
      suppliers: (current.suppliers ?? []).filter((item) => item.name.trim().toLowerCase() !== supplierName.trim().toLowerCase()),
      supplierPayments: (current.supplierPayments ?? []).filter((item) => item.supplierName.trim().toLowerCase() !== supplierName.trim().toLowerCase()),
    }));
    notify(`Supplier profile "${supplierName}" deleted`);
  };
  const saveEditedProfile = (name: string, phone?: string, address?: string) => {
    if (!editingProfile) return;
    const oldName = editingProfile.name;
    setStore((current) => {
      const existing = (current.suppliers ?? []).find((s) => s.name.trim().toLowerCase() === oldName.trim().toLowerCase());
      const otherSuppliers = (current.suppliers ?? []).filter((s) => s.name.trim().toLowerCase() !== oldName.trim().toLowerCase());
      const updatedSupplier = {
        id: existing?.id ?? nextId(current.suppliers ?? []),
        name,
        phone,
        address,
        createdAt: existing?.createdAt ?? isoToday(),
      };
      const businessExpenses = current.businessExpenses.map((e) =>
        e.paidTo.trim().toLowerCase() === oldName.trim().toLowerCase() ? { ...e, paidTo: name } : e
      );
      const supplierPayments = (current.supplierPayments ?? []).map((p) =>
        p.supplierName.trim().toLowerCase() === oldName.trim().toLowerCase() ? { ...p, supplierName: name } : p
      );
      return {
        ...current,
        suppliers: [...otherSuppliers, updatedSupplier],
        businessExpenses,
        supplierPayments,
      };
    });
    setEditingProfile(null);
    notify(`Supplier profile "${name}" updated`);
  };
  return <><PageHead title="Supplier profiles" detail="Supplier transactions, client billing, profit, bulk payments, and running balances" action="Add supplier transaction" onAction={() => setEntryOpen(true)}/><div className="op-toolbar"><label className="op-search"><Search/><input placeholder="Search supplier, client, or work" value={search} onChange={(event) => setSearch(event.target.value)}/></label><p>{profiles.length} suppliers · {allRecords.length} transactions</p></div><section className="op-metrics three"><Metric label="Supplier charges" value={money(totalCharges)} detail="All displayed transactions" icon={ReceiptText}/><Metric label="Amount paid" value={money(totalPaid)} detail="Including bulk payments" icon={Check}/><Metric label="Running balance" value={money(totalCharges - totalPaid)} detail={totalCharges - totalPaid < 0 ? "Advance credit with suppliers" : "Amount payable"} icon={WalletCards}/></section><section className="op-supplier-profiles">{profiles.length ? profiles.map((profile) => <article className="op-supplier-profile" key={profile.supplierName}><header><div><UserRound/><span><h2>{profile.supplierName}</h2>{(profile.phone || profile.address) && <small style={{ display: "block", color: "#64748b" }}>{[profile.phone, profile.address].filter(Boolean).join(" · ")}</small>}<small>{profile.records.length} transactions · {profile.bulkPayments.length} bulk payments</small></span></div><div style={{ display: "flex", gap: "8px", alignItems: "center" }}><button className="op-icon" title={`Edit ${profile.supplierName} profile`} onClick={() => setEditingProfile({ name: profile.supplierName, phone: profile.phone, address: profile.address })}><Pencil size={16}/></button><Button secondary onClick={() => setPaymentSupplier(profile.supplierName)}><Banknote size={16}/>Add bulk payment</Button><button className="op-icon delete" title={`Delete ${profile.supplierName} profile`} onClick={() => deleteSupplierProfile(profile.supplierName)}><Trash2 size={16}/></button></div></header><div className="op-supplier-summary"><p><span>Supplier charges</span><b>{money(profile.charges)}</b></p><p><span>Paid</span><b>{money(profile.paid)}</b></p><p><span>Client billing</span><b>{money(profile.clientBilling)}</b></p><p><span>Profit</span><b className={profile.profit < 0 ? "op-loss" : "op-profit"}>{money(profile.profit)}</b></p><p><span>Balance</span><strong className={profile.balance < 0 ? "op-profit" : "op-loss"}>{money(profile.balance)}</strong></p></div><div className="op-supplier-transactions">{profile.records.map((expense) => <div key={expense.id}><time>{fmt(expense.date)}</time><span><b>{expense.clientName || "Direct maintenance"}</b><small>{expense.category === "Printing" ? "Banner printing" : expense.category}{expense.description ? ` · ${expense.description}` : ""}{expense.campaignId ? " · Campaign linked" : ""} · {expense.quantity || 0} {expense.unit || "units"}{expense.supplierCalcMode === "per_1000" ? ` @ ${money(expense.supplierRate ?? expense.amount)} / 1,000` : expense.supplierCalcMode === "total" ? ` · Total ${money(expense.supplierRate ?? expense.amount)}` : ` × ${money(expense.supplierRate ?? expense.amount)}`}{expense.discount ? ` · Disc: ${money(expense.discount)}` : ""}</small></span><b>{money(expense.amount)}</b><strong className={expenseProfit(expense) < 0 ? "op-loss" : "op-profit"}>{money(expenseProfit(expense))} profit</strong><button className="op-icon" title="Delete transaction" onClick={() => remove("businessExpenses", expense.id)}><Trash2 size={16}/></button></div>)}{profile.bulkPayments.map((payment) => <div className="is-payment" key={`payment-${payment.id}`}><time>{fmt(payment.date)}</time><span><b>Bulk payment ({payment.mode || "Cash"})</b><small>{payment.reference || payment.note || "Supplier account payment"}</small></span><b>{money(payment.amount)}</b><strong>Credit</strong><button className="op-icon" title="Print receipt" onClick={() => setReceiptModal({ paidTo: profile.supplierName, description: "Bulk supplier account payment", payment })}><Printer size={16}/></button><button className="op-icon" title="Delete bulk payment" onClick={() => { if (!window.confirm("Delete this bulk supplier payment?")) return; setStore((current) => ({ ...current, supplierPayments: (current.supplierPayments ?? []).filter((item) => item.id !== payment.id) })); notify("Bulk supplier payment deleted"); }}><Trash2 size={16}/></button></div>)}</div></article>) : <div className="op-empty-state"><ReceiptText/><h2>No supplier profiles found</h2><p>{normalizedSearch ? "Try another search." : "Add a supplier transaction to create the first profile."}</p></div>}</section>{editingProfile && <SupplierProfileForm initialData={editingProfile} close={() => setEditingProfile(null)} save={saveEditedProfile}/>} {entryOpen && <MaintenanceEntryForm store={store} close={() => setEntryOpen(false)} save={(expense) => { setStore((current) => ({ ...current, businessExpenses: [...current.businessExpenses, expense] })); setEntryOpen(false); notify("Supplier transaction saved"); }} saveMany={(expenses) => { setStore((current) => { const baseId = nextId(current.businessExpenses); return { ...current, businessExpenses: [...current.businessExpenses, ...expenses.map((item, idx) => ({ ...item, id: baseId + idx }))] }; }); setEntryOpen(false); notify(expenses.length > 1 ? `${expenses.length} supplier transactions saved` : "Supplier transaction saved"); }}/>} {selectedProfile && <SupplierBulkPaymentModal supplierName={selectedProfile.supplierName} balance={selectedProfile.balance} close={() => setPaymentSupplier(null)} save={(date, paymentAmount, mode, reference, note) => { setStore((current) => { const supplierPayments = current.supplierPayments ?? []; return { ...current, supplierPayments: [...supplierPayments, { id: nextId(supplierPayments), supplierName: selectedProfile.supplierName, date, amount: paymentAmount, mode, reference, note }] }; }); setPaymentSupplier(null); notify("Bulk supplier payment saved"); }}/>} {receiptModal && <MaintenancePaymentReceiptModal store={store} paidTo={receiptModal.paidTo} description={receiptModal.description} category={receiptModal.category} payment={receiptModal.payment} close={() => setReceiptModal(null)} />}</>;
}

export function SupplierStatementPrint({ store, supplierName, records, payments, close }: { store: FleetStore; supplierName: string; records: FleetStore["businessExpenses"]; payments: FleetStore["supplierPayments"]; close: () => void }) {
  const supplierInfo = (store.suppliers ?? []).find((s) => s.name.trim().toLowerCase() === supplierName.toLowerCase());
  const charges = records.reduce((sum, expense) => sum + expense.amount, 0);
  const paid = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const clientBilling = records.reduce((sum, expense) => sum + expenseClientBilling(expense), 0);
  const balance = charges - paid;
  return <div className="invoice-backdrop"><div className="invoice-dialog"><div className="invoice-toolbar"><Button secondary onClick={close}><X size={17}/>Close</Button><Button onClick={() => window.print()}><Printer size={17}/>Print / PDF</Button></div><article className="invoice-sheet op-supplier-statement"><InvoiceHeader title="SUPPLIER ACCOUNT STATEMENT" badge="SUPPLIER STATEMENT" company={store.company} /><section className="invoice-meta"><div><p><b>Supplier:</b> {supplierName}</p>{supplierInfo?.phone && <p style={{ margin: "2px 0 0" }}><b>Phone:</b> {supplierInfo.phone}</p>}{supplierInfo?.address && <p style={{ margin: "2px 0 0" }}><b>Address:</b> {supplierInfo.address}</p>}</div><p><b>Statement date</b><br/>{fmt(isoToday())}</p><p className="invoice-bill-to"><b>Running balance</b><br/>{money(balance)}<br/><span>{balance < 0 ? "Advance credit" : "Amount payable"}</span></p></section><section className="op-supplier-print-summary"><p><span>Supplier charges</span><strong>{money(charges)}</strong></p><p><span>Bulk paid</span><strong>{money(paid)}</strong></p><p><span>Client amount</span><strong>{money(clientBilling)}</strong></p><p><span>Profit</span><strong>{money(clientBilling - charges)}</strong></p></section><h2 className="op-print-section-title">Charges</h2><table className="invoice-expenses op-supplier-print-table"><thead><tr><th>Date</th><th>Category and details</th><th>Client</th><th>Quantity</th><th>Charge</th><th>Profit</th></tr></thead><tbody>{records.length ? records.map((expense) => <tr key={expense.id}><td>{fmt(expense.date)}</td><td><b>{expense.category === "Printing" ? "Banner printing" : expense.category}</b><br/>{expense.description}</td><td>{expense.clientName || "—"}</td><td>{expense.quantity || 0} {expense.unit || "units"}</td><td>{money(expense.amount)}</td><td>{money(expenseProfit(expense))}</td></tr>) : <tr><td colSpan={6}>No charges recorded</td></tr>}</tbody></table><h2 className="op-print-section-title">Bulk payments</h2><table className="invoice-expenses op-supplier-print-table"><thead><tr><th>Date</th><th>Reference / note</th><th>Amount</th></tr></thead><tbody>{payments.length ? payments.map((payment) => <tr key={payment.id}><td>{fmt(payment.date)}</td><td>{payment.reference || payment.note || "Supplier account payment"}</td><td>{money(payment.amount)}</td></tr>) : <tr><td colSpan={3}>No bulk payments recorded</td></tr>}</tbody></table><section className="op-invoice-total"><p><span>Final balance</span><strong>{money(balance)}</strong></p></section></article></div></div>;
}

export function SupplierLedgerPrint({ store, supplierName, records, payments, close }: { store: FleetStore; supplierName: string; records: FleetStore["businessExpenses"]; payments: FleetStore["supplierPayments"]; close: () => void }) {
  const supplierInfo = (store.suppliers ?? []).find((s) => s.name.trim().toLowerCase() === supplierName.toLowerCase());
  const charges = records.reduce((sum, expense) => sum + expense.amount, 0);
  const paid = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const clientAmount = records.reduce((sum, expense) => sum + expenseClientBilling(expense), 0);
  const balance = charges - paid;
  return <div className="invoice-backdrop"><div className="invoice-dialog op-plain-ledger-dialog"><div className="invoice-toolbar"><Button secondary onClick={close}><X size={17}/>Close</Button><Button onClick={() => window.print()}><Printer size={17}/>Print / PDF</Button></div><article className="op-supplier-ledger-sheet"><header><div><h1>{supplierName}</h1>{(supplierInfo?.phone || supplierInfo?.address) && <p style={{ margin: "2px 0 4px", fontSize: "13px", color: "#475569" }}>{[supplierInfo.phone ? `Phone: ${supplierInfo.phone}` : "", supplierInfo.address ? `Address: ${supplierInfo.address}` : ""].filter(Boolean).join(" · ")}</p>}<p>Supplier ledger · {fmt(isoToday())}</p></div><strong>{money(balance)}<small>{balance < 0 ? "Advance credit" : "Amount payable"}</small></strong></header><table className="op-supplier-ledger-table op-supplier-ledger-summary"><thead><tr><th>Supplier charges</th><th>Bulk paid</th><th>Client amount</th><th>Balance</th></tr></thead><tbody><tr><td>{money(charges)}</td><td>{money(paid)}</td><td>{money(clientAmount)}</td><td>{money(balance)}</td></tr></tbody></table><table className="op-supplier-ledger-table"><thead><tr><th>Date</th><th>Record</th><th>Client / details</th><th>Quantity</th><th>Charge</th><th>Bulk paid</th></tr></thead><tbody>{records.map((expense) => <tr key={`charge-${expense.id}`}><td>{fmt(expense.date)}</td><td><b>{expense.category === "Printing" ? "Banner printing" : expense.category}</b><br/>{expense.description}</td><td>{expense.clientName || "No client"}{expense.campaignId ? " · Campaign linked" : ""}</td><td>{expense.quantity || 0} {expense.unit || "units"}</td><td>{money(expense.amount)}</td><td>—</td></tr>)}{payments.map((payment) => <tr className="is-payment" key={`payment-${payment.id}`}><td>{fmt(payment.date)}</td><td><b>Bulk payment</b></td><td>{payment.reference || payment.note || "Supplier account payment"}</td><td>—</td><td>—</td><td>{money(payment.amount)}</td></tr>)}{!records.length && !payments.length ? <tr><td colSpan={6}>No records available</td></tr> : null}</tbody></table></article></div></div>;
}

function WorkBillPrint({
  store,
  partyName,
  phone,
  address,
  records,
  close,
}: {
  store: FleetStore;
  partyName: string;
  phone?: string;
  address?: string;
  records: FleetStore["businessExpenses"];
  close: () => void;
}) {
  const sorted = [...records].sort((left, right) => left.date.localeCompare(right.date) || left.id - right.id);
  const totalAmount = sorted.reduce((sum, expense) => sum + expense.amount, 0);
  const totalDiscount = sorted.reduce((sum, expense) => sum + (expense.discount ?? 0), 0);
  const grossTotal = totalAmount + totalDiscount;
  const uniqueDates = Array.from(new Set(sorted.map((item) => item.date).filter(Boolean)));
  const billDateLabel =
    uniqueDates.length === 0
      ? fmt(isoToday())
      : uniqueDates.length === 1
        ? fmt(uniqueDates[0])
        : `${fmt(uniqueDates[0])} to ${fmt(uniqueDates[uniqueDates.length - 1])}`;

  return (
    <div className="invoice-backdrop">
      <div className="invoice-dialog op-plain-ledger-dialog">
        <div className="invoice-toolbar">
          <Button secondary onClick={close}>
            <X size={17} />
            Close
          </Button>
          <Button onClick={() => window.print()}>
            <Printer size={17} />
            Print / PDF
          </Button>
        </div>
        <article className="invoice-sheet op-invoice op-other-bill-print">
          <InvoiceHeader
            title="BILL"
            badge="BILL"
            company={store.company}
          />
          <section className="invoice-meta">
            <p>
              <b>Bill Date:</b> {billDateLabel}
            </p>
            <p>
              <b>Items:</b> {sorted.length} {sorted.length === 1 ? "item" : "items"}
            </p>
            <p className="invoice-bill-to">
              <b>Bill To:</b> {partyName}
              <br />
              <span>
                {phone || "No phone"}
                {address ? (
                  <>
                    <br />
                    {address}
                  </>
                ) : null}
              </span>
            </p>
          </section>

          <table className="invoice-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Work / Item Details</th>
                <th>Quantity / Sizes</th>
                <th>Rate</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {sorted.length ? (
                sorted.map((expense) => {
                  const hasCustomSizeRates = Boolean(
                    expense.sizeEntries?.some((entry) => entry.rate !== undefined),
                  );
                  return (
                    <tr key={expense.id}>
                      <td>{fmt(expense.date)}</td>
                      <td>
                        <b>{expense.category === "Printing" ? "Banner printing" : expense.category}</b>
                        {expense.description ? (
                          <>
                            <br />
                            {expense.description}
                          </>
                        ) : null}
                        {expense.clientName ? (
                          <>
                            <br />
                            <small>Client: {expense.clientName}</small>
                          </>
                        ) : null}
                      </td>
                      <td>
                        {expense.sizeEntries && expense.sizeEntries.length > 0 ? (
                          <>
                            {expense.sizeEntries.map((entry, idx) => (
                              <React.Fragment key={idx}>
                                {idx > 0 && <br />}
                                {entry.width}×{entry.height} ft{entry.count > 1 ? ` × ${entry.count}` : ""}
                                {entry.rate !== undefined ? ` @ ${money(entry.rate)}` : ""}
                              </React.Fragment>
                            ))}
                            <br />
                            <small>Total: {expense.quantity || 0} sq ft</small>
                          </>
                        ) : expense.sizeWidth && expense.sizeHeight ? (
                          <>
                            {expense.sizeWidth}×{expense.sizeHeight} ft
                            {(expense.sizeCount ?? 1) > 1 ? ` × ${expense.sizeCount}` : ""}
                            <br />
                            <small>Total: {expense.quantity || 0} sq ft</small>
                          </>
                        ) : (
                          `${expense.quantity || 0} ${expense.unit || "units"}`
                        )}
                      </td>
                      <td>
                        {hasCustomSizeRates
                          ? "Per size"
                          : expense.supplierCalcMode === "per_1000"
                            ? `${money(expense.supplierRate ?? expense.amount)} / 1,000`
                            : expense.supplierCalcMode === "total"
                              ? "Lump sum"
                              : money(expense.supplierRate ?? expense.amount)}
                      </td>
                      <td>
                        {money(expense.amount)}
                        {expense.discount ? (
                          <>
                            <br />
                            <small>Disc: −{money(expense.discount)}</small>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5}>No bill items selected</td>
                </tr>
              )}
            </tbody>
          </table>

          <section className="op-invoice-total">
            {totalDiscount > 0 && (
              <>
                <p>
                  <span>Gross Total</span>
                  <b>{money(grossTotal)}</b>
                </p>
                <p>
                  <span>Discount</span>
                  <b>−{money(totalDiscount)}</b>
                </p>
              </>
            )}
            <p>
              <span>Total Bill Amount</span>
              <strong>{money(totalAmount)}</strong>
            </p>
          </section>

          <footer className="invoice-footer">
            <div>
              <h3>Bank details for RTGS / NEFT</h3>
              <p><b>Account:</b> {store.company.accountName}</p>
              <p><b>Bank:</b> {store.company.bankName} · {store.company.branch}</p>
              <p><b>A/C No:</b> {store.company.accountNumber || "Update in company settings"}</p>
              <p><b>IFSC:</b> {store.company.ifsc || "Update in company settings"}</p>
              {store.company.pan && <p><b>PAN No:</b> {store.company.pan}</p>}
            </div>
            <div className="invoice-signature">
              <p>For {store.company.name}</p>
              <Image
                className="invoice-signature-mark"
                src="/sign.png"
                alt="Authorized Signatory"
                width={700}
                height={278}
              />
              <b>Authorized Signatory</b>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}

function AscendingSupplierLedgerPrint({
  store,
  supplierName,
  phone,
  address,
  from,
  to,
  records,
  payments,
  close,
}: {
  store: FleetStore;
  supplierName: string;
  phone?: string;
  address?: string;
  from?: string;
  to?: string;
  records: FleetStore["businessExpenses"];
  payments: FleetStore["supplierPayments"];
  close: () => void;
}) {
  const charges = records.reduce((sum, expense) => sum + expense.amount, 0);
  const paid = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const clientAmount = records.reduce((sum, expense) => sum + expenseClientBilling(expense), 0);
  const balance = charges - paid;
  const rows = [
    ...records.map((expense) => ({ date: expense.date, id: expense.id, kind: "charge" as const, expense })),
    ...payments.map((payment) => ({ date: payment.date, id: payment.id, kind: "payment" as const, payment })),
  ].sort((left, right) => left.date.localeCompare(right.date) || left.kind.localeCompare(right.kind) || left.id - right.id);
  return (
    <div className="invoice-backdrop">
      <div className="invoice-dialog op-plain-ledger-dialog">
        <div className="invoice-toolbar">
          <Button secondary onClick={close}>
            <X size={17} />
            Close
          </Button>
          <Button onClick={() => window.print()}>
            <Printer size={17} />
            Print / PDF
          </Button>
        </div>
        <article className="invoice-sheet op-client-statement-sheet">
          <InvoiceHeader
            title="SUPPLIER STATEMENT OF ACCOUNT & LEDGER"
            badge="SUPPLIER LEDGER"
            company={store.company}
          />
          <section className="invoice-meta">
            <p>
              <b>Statement Period</b>
              <br />
              {from && to ? `${fmt(from)} to ${fmt(to)}` : "All Time"}
            </p>
            <p>
              <b>Statement Date</b>
              <br />
              {fmt(isoToday())}
            </p>
            <p className="invoice-bill-to">
              <b>Supplier / Party</b>
              <br />
              <strong>{supplierName}</strong>
              <br />
              <span>
                {phone || "No phone"}
                {address ? (
                  <>
                    <br />
                    {address}
                  </>
                ) : null}
              </span>
            </p>
          </section>

          <section className="op-client-print-summary">
            <p>
              <span>Supplier Charges</span>
              <strong>{money(charges)}</strong>
            </p>
            <p>
              <span>Bulk Paid</span>
              <strong style={{ color: "#1f6a53" }}>{money(paid)}</strong>
            </p>
            <p>
              <span>Client Amount</span>
              <strong>{money(clientAmount)}</strong>
            </p>
            <p>
              <span>{balance < 0 ? "Advance Credit" : "Amount Payable"}</span>
              <strong style={{ color: balance > 0 ? "#9a493d" : "#1f6a53" }}>
                {money(balance)}
              </strong>
            </p>
          </section>

          <h2 className="op-print-section-title">Supplier Ledger &amp; Charges</h2>
          <table className="invoice-expenses op-client-print-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Record</th>
                <th>Client / Details</th>
                <th>Quantity / Sizes</th>
                <th>Charge</th>
                <th>Bulk Paid</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) =>
                row.kind === "charge" ? (
                  <tr key={`charge-${row.id}`}>
                    <td>{fmt(row.date)}</td>
                    <td>
                      <b>{row.expense.category === "Printing" ? "Banner printing" : row.expense.category}</b>
                      <br />
                      {row.expense.description}
                    </td>
                    <td>{row.expense.clientName || "No client"}{row.expense.campaignId ? " · Campaign linked" : ""}</td>
                    <td>
                      {row.expense.sizeEntries && row.expense.sizeEntries.length > 0
                        ? `${row.expense.sizeEntries
                            .map((entry) => `${entry.width}×${entry.height} ft${entry.count > 1 ? ` × ${entry.count}` : ""}${entry.rate !== undefined ? ` @ ${money(entry.rate)}` : ""}`)
                            .join(" + ")} (${row.expense.quantity || 0} sq ft)`
                        : row.expense.sizeWidth && row.expense.sizeHeight
                          ? `${row.expense.sizeWidth}×${row.expense.sizeHeight} ft${(row.expense.sizeCount ?? 1) > 1 ? ` × ${row.expense.sizeCount}` : ""} (${row.expense.quantity || 0} sq ft)`
                          : `${row.expense.quantity || 0} ${row.expense.unit || "units"}`}
                    </td>
                    <td>{money(row.expense.amount)}</td>
                    <td>—</td>
                  </tr>
                ) : (
                  <tr className="is-payment" key={`payment-${row.id}`}>
                    <td>{fmt(row.date)}</td>
                    <td><b>Bulk payment</b></td>
                    <td>{row.payment.reference || row.payment.note || "Supplier account payment"}</td>
                    <td>—</td>
                    <td>—</td>
                    <td>{money(row.payment.amount)}</td>
                  </tr>
                )
              )}
              {!rows.length ? <tr><td colSpan={6}>No records available in selected date range</td></tr> : null}
            </tbody>
          </table>

          <section className="op-invoice-total">
            <p>
              <span>{balance < 0 ? "Final Advance Credit" : "Final Amount Payable"}</span>
              <strong style={{ color: balance > 0 ? "#9a493d" : "#1f6a53" }}>
                {money(balance)}
              </strong>
            </p>
          </section>

          <footer className="invoice-footer">
            <div>
              <h3>Bank details for RTGS / NEFT</h3>
              <p><b>Account:</b> {store.company.accountName}</p>
              <p><b>Bank:</b> {store.company.bankName} · {store.company.branch}</p>
              <p><b>A/C No:</b> {store.company.accountNumber || "Update in company settings"}</p>
              <p><b>IFSC:</b> {store.company.ifsc || "Update in company settings"}</p>
            </div>
            <div className="invoice-signature">
              <p>For {store.company.name}</p>
              <Image
                className="invoice-signature-mark"
                src="/sign.png"
                alt="Authorized Signatory"
                width={700}
                height={278}
              />
              <b>Authorized Signatory</b>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}

export function SupplierCardsView({
  store,
  setStore,
  notify,
  remove,
}: {
  store: FleetStore;
  setStore: React.Dispatch<React.SetStateAction<FleetStore>>;
  notify: (message: string) => void;
  remove: (collection: "employees" | "vehicles" | "clients" | "businessExpenses", id: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState<string>("");
  const [to, setTo] = useState<string>("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<{ name: string; phone?: string; address?: string } | null>(null);
  const [chargeSupplier, setChargeSupplier] = useState<string | null>(null);
  const [editingCharge, setEditingCharge] = useState<FleetStore["businessExpenses"][number] | null>(null);
  const [paymentSupplier, setPaymentSupplier] = useState<string | null>(null);
  const [printSupplier, setPrintSupplier] = useState<string | null>(null);
  const [selectedChargeIds, setSelectedChargeIds] = useState<Set<number>>(() => new Set());
  const [customPrint, setCustomPrint] = useState<{
    partyName: string;
    phone?: string;
    address?: string;
    records: FleetStore["businessExpenses"];
  } | null>(null);
  const [expandedSuppliers, setExpandedSuppliers] = useState<Set<string>>(() => new Set());
  const [receiptModal, setReceiptModal] = useState<{ paidTo: string; description?: string; category?: string; payment: { id?: number; date: string; amount: number; mode?: PaymentMode; reference?: string; note?: string } } | null>(null);

  const categories = new Set<BusinessExpenseCategory>(maintenanceWorkCategories);
  const allRecords = store.businessExpenses.filter((expense) => categories.has(expense.category));
  const names = Array.from(
    new Map(
      [
        ...(store.suppliers ?? []).map((supplier) => supplier.name),
        ...allRecords.map((expense) => expense.paidTo.trim()),
      ]
        .filter(Boolean)
        .map((name) => [name.toLowerCase(), name])
    ).values()
  );

  const inRange = (d: string) => (!from || d >= from) && (!to || d <= to);
  const isFiltered = Boolean(from || to);
  const normalizedSearch = search.trim().toLowerCase();

  const profiles = names
    .map((supplierName) => {
      const supplierInfo = (store.suppliers ?? []).find((s) => s.name.trim().toLowerCase() === supplierName.toLowerCase());
      const allSupplierRecords = allRecords
        .filter((expense) => expense.paidTo.trim().toLowerCase() === supplierName.toLowerCase())
        .sort((left, right) => right.date.localeCompare(left.date));
      const allSupplierPayments = (store.supplierPayments ?? [])
        .filter((payment) => payment.supplierName.trim().toLowerCase() === supplierName.toLowerCase())
        .sort((left, right) => right.date.localeCompare(left.date));

      const records = allSupplierRecords.filter((expense) => inRange(expense.date));
      const payments = allSupplierPayments.filter((payment) => inRange(payment.date));

      const charges = records.reduce((sum, expense) => sum + expense.amount, 0);
      const paid = payments.reduce((sum, payment) => sum + payment.amount, 0);
      const clientBilling = records.reduce((sum, expense) => sum + expenseClientBilling(expense), 0);
      return {
        supplierName,
        phone: supplierInfo?.phone,
        address: supplierInfo?.address,
        records,
        payments,
        totalRecordsCount: allSupplierRecords.length,
        totalPaymentsCount: allSupplierPayments.length,
        charges,
        paid,
        clientBilling,
        profit: clientBilling - charges,
        balance: charges - paid,
      };
    })
    .filter((profile) => !normalizedSearch || `${profile.supplierName} ${profile.phone ?? ""} ${profile.address ?? ""} ${profile.records.map((record) => `${record.description} ${record.clientName ?? ""}`).join(" ")}`.toLowerCase().includes(normalizedSearch))
    .sort((left, right) => left.supplierName.localeCompare(right.supplierName));

  const selectedPaymentProfile = profiles.find((profile) => profile.supplierName === paymentSupplier);
  const selectedPrintProfile = profiles.find((profile) => profile.supplierName === printSupplier);
  const totalCharges = profiles.reduce((sum, profile) => sum + profile.charges, 0);
  const totalPaid = profiles.reduce((sum, profile) => sum + profile.paid, 0);
  const totalPeriodRecords = profiles.reduce((sum, profile) => sum + profile.records.length, 0);
  const supplierKey = (supplierName: string) => supplierName.trim().toLowerCase();
  const allCollapsed = profiles.length > 0 && profiles.every((profile) => !expandedSuppliers.has(supplierKey(profile.supplierName)));
  const toggleSupplier = (supplierName: string) => {
    const key = supplierKey(supplierName);
    setExpandedSuppliers((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const expandSupplier = (supplierName: string) => {
    const key = supplierKey(supplierName);
    setExpandedSuppliers((current) => {
      if (current.has(key)) return current;
      const next = new Set(current);
      next.add(key);
      return next;
    });
  };
  const toggleAllSuppliers = () => {
    if (allCollapsed) {
      setExpandedSuppliers(new Set(profiles.map((profile) => supplierKey(profile.supplierName))));
      return;
    }
    setExpandedSuppliers(new Set());
  };

  const saveProfile = (name: string, phone?: string, address?: string) => {
    if (editingProfile) {
      const oldName = editingProfile.name;
      setStore((current) => {
        const existing = (current.suppliers ?? []).find((s) => s.name.trim().toLowerCase() === oldName.trim().toLowerCase());
        const otherSuppliers = (current.suppliers ?? []).filter((s) => s.name.trim().toLowerCase() !== oldName.trim().toLowerCase());
        const updatedSupplier = {
          id: existing?.id ?? nextId(current.suppliers ?? []),
          name,
          phone,
          address,
          createdAt: existing?.createdAt ?? isoToday(),
        };

        const businessExpenses = current.businessExpenses.map((e) =>
          e.paidTo.trim().toLowerCase() === oldName.trim().toLowerCase() ? { ...e, paidTo: name } : e
        );
        const supplierPayments = (current.supplierPayments ?? []).map((p) =>
          p.supplierName.trim().toLowerCase() === oldName.trim().toLowerCase() ? { ...p, supplierName: name } : p
        );

        return {
          ...current,
          suppliers: [...otherSuppliers, updatedSupplier],
          businessExpenses,
          supplierPayments,
        };
      });
      setEditingProfile(null);
      notify(`Supplier profile "${name}" updated`);
      return;
    }

    if ((store.suppliers ?? []).some((supplier) => supplier.name.trim().toLowerCase() === name.toLowerCase()) || names.some((supplierName) => supplierName.toLowerCase() === name.toLowerCase())) {
      notify("Supplier profile already exists");
      return;
    }
    setStore((current) => ({
      ...current,
      suppliers: [
        ...(current.suppliers ?? []),
        {
          id: nextId(current.suppliers ?? []),
          name,
          phone,
          address,
          createdAt: isoToday(),
        },
      ],
    }));
    setProfileOpen(false);
    notify("Supplier profile created");
  };

  const deleteSupplierProfile = (supplierName: string) => {
    if (!window.confirm(`Delete supplier profile "${supplierName}"? This will remove the supplier card and its bulk payments.`)) return;
    setStore((current) => ({
      ...current,
      suppliers: (current.suppliers ?? []).filter((item) => item.name.trim().toLowerCase() !== supplierName.trim().toLowerCase()),
      supplierPayments: (current.supplierPayments ?? []).filter((item) => item.supplierName.trim().toLowerCase() !== supplierName.trim().toLowerCase()),
    }));
    notify(`Supplier profile "${supplierName}" deleted`);
  };

  return (
    <>
      <PageHead
        title="Supplier profiles"
        detail="Create supplier cards, then add charges and bulk payments"
        action="Add supplier profile"
        onAction={() => setProfileOpen(true)}
      />

      {/* Date Filter Toolbar */}
      <div
        className="op-toolbar"
        style={{
          background: "#f3f7f4",
          padding: "10px 14px",
          borderRadius: "7px",
          flexWrap: "wrap",
          gap: "8px",
          margin: "12px 0",
        }}
      >
        <label className="op-field" style={{ margin: 0 }}>
          <span>From Date</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="op-field" style={{ margin: 0 }}>
          <span>To Date</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <Button
          secondary
          onClick={() => {
            setFrom(`${isoToday().slice(0, 7)}-01`);
            setTo(isoToday());
          }}
        >
          This Month
        </Button>
        <Button
          secondary
          onClick={() => {
            setFrom(`${isoToday().slice(0, 4)}-01-01`);
            setTo(isoToday());
          }}
        >
          This Year
        </Button>
        <Button
          secondary
          onClick={() => {
            setFrom("");
            setTo("");
          }}
        >
          All Time
        </Button>
      </div>

      <div className="op-toolbar" style={{ alignItems: "center" }}>
        <label className="op-search">
          <Search />
          <input
            placeholder="Search supplier, client, or work"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <p>
          Showing <b>{profiles.length}</b> suppliers · <b>{totalPeriodRecords}</b> charges
          {isFiltered ? ` (${from ? fmt(from) : "Start"} to ${to ? fmt(to) : "Today"})` : " (All Time)"}
        </p>
        {profiles.length > 0 && (
          <Button secondary onClick={toggleAllSuppliers} style={{ marginLeft: "auto" }}>
            <ChevronDown
              size={16}
              aria-hidden="true"
              style={{
                transform: allCollapsed ? "rotate(0deg)" : "rotate(180deg)",
                transition: "transform 0.15s ease",
              }}
            />
            {allCollapsed ? "Expand all" : "Collapse all"}
          </Button>
        )}
      </div>

      <section className="op-metrics three">
        <Metric
          label={isFiltered ? "Charges in period" : "Supplier charges"}
          value={money(totalCharges)}
          detail={isFiltered ? `${totalPeriodRecords} charges in selected period` : "All displayed charges"}
          icon={ReceiptText}
        />
        <Metric
          label={isFiltered ? "Paid in period" : "Bulk amount paid"}
          value={money(totalPaid)}
          detail="Supplier payments recorded"
          icon={Check}
        />
        <Metric
          label={isFiltered ? "Period balance" : "Running balance"}
          value={money(totalCharges - totalPaid)}
          detail={totalCharges - totalPaid < 0 ? "Advance credit with suppliers" : "Amount payable"}
          icon={WalletCards}
        />
      </section>

      <section className="op-supplier-profiles">
        {profiles.length ? (
          profiles.map((profile, index) => {
            const isCollapsed = !expandedSuppliers.has(supplierKey(profile.supplierName));
            const transactionsId = `supplier-transactions-${profile.supplierName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${index}`;
            const selectedRecords = profile.records.filter((expense) => selectedChargeIds.has(expense.id));
            return (
            <article className="op-supplier-profile" key={profile.supplierName}>
              <header>
                <div>
                  <UserRound />
                  <span>
                    <span className="op-supplier-title-row">
                      <h2>{profile.supplierName}</h2>
                      <button
                        className="op-icon"
                        title={`Edit ${profile.supplierName} profile`}
                        onClick={() => setEditingProfile({ name: profile.supplierName, phone: profile.phone, address: profile.address })}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        className="op-icon"
                        title={`Print ${profile.supplierName} statement`}
                        onClick={() => setPrintSupplier(profile.supplierName)}
                      >
                        <Printer size={17} />
                      </button>
                      <button
                        className="op-icon delete"
                        title={`Delete ${profile.supplierName} profile`}
                        onClick={() => deleteSupplierProfile(profile.supplierName)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </span>
                    {(profile.phone || profile.address) && (
                      <small style={{ display: "block", color: "#64748b", margin: "1px 0" }}>
                        {[profile.phone, profile.address].filter(Boolean).join(" · ")}
                      </small>
                    )}
                    <small>
                      {profile.records.length} charges · {profile.payments.length} bulk payments
                      {isFiltered ? ` (Filtered: ${from ? fmt(from) : "Start"} to ${to ? fmt(to) : "Today"})` : ""}
                    </small>
                  </span>
                </div>
                <span className="op-supplier-card-actions">
                  {selectedRecords.length > 0 && (
                    <Button
                      secondary
                      onClick={() =>
                        setCustomPrint({
                          partyName: profile.supplierName,
                          phone: profile.phone,
                          address: profile.address,
                          records: selectedRecords,
                        })
                      }
                    >
                      <Printer size={16} />
                      Print selected ({selectedRecords.length})
                    </Button>
                  )}
                  <Button secondary onClick={() => setChargeSupplier(profile.supplierName)}>
                    <Plus size={16} />
                    Add charge
                  </Button>
                  <Button secondary onClick={() => setPaymentSupplier(profile.supplierName)}>
                    <Banknote size={16} />
                    Add bulk payment
                  </Button>
                  <Button
                    secondary
                    onClick={() => toggleSupplier(profile.supplierName)}
                    aria-expanded={!isCollapsed}
                    aria-controls={transactionsId}
                  >
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      style={{
                        transform: isCollapsed ? "rotate(0deg)" : "rotate(180deg)",
                        transition: "transform 0.15s ease",
                      }}
                    />
                    {isCollapsed ? "Expand" : "Collapse"}
                  </Button>
                </span>
              </header>
              <div className="op-supplier-summary">
                <p>
                  <span>Supplier charges</span>
                  <b>{money(profile.charges)}</b>
                </p>
                <p>
                  <span>Bulk paid</span>
                  <b>{money(profile.paid)}</b>
                </p>
                <p>
                  <span>Client amount</span>
                  <b>{money(profile.clientBilling)}</b>
                </p>
                <p>
                  <span>Profit</span>
                  <b className={profile.profit < 0 ? "op-loss" : "op-profit"}>{money(profile.profit)}</b>
                </p>
                <p>
                  <span>Balance</span>
                  <strong className={profile.balance < 0 ? "op-profit" : "op-loss"}>{money(profile.balance)}</strong>
                </p>
              </div>
              {!isCollapsed && (
              <div className="op-supplier-transactions" id={transactionsId}>
                {profile.records.map((expense) => (
                  <div key={expense.id}>
                    <time>
                      <label style={{ display: "flex", alignItems: "center", gap: "7px", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={selectedChargeIds.has(expense.id)}
                          aria-label={`Select charge from ${fmt(expense.date)}`}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setSelectedChargeIds((current) => {
                              const next = new Set(current);
                              if (checked) next.add(expense.id);
                              else next.delete(expense.id);
                              return next;
                            });
                          }}
                          style={{ width: "15px", height: "15px", accentColor: "#236c58", flexShrink: 0 }}
                        />
                        <span>{fmt(expense.date)}</span>
                      </label>
                    </time>
                    <span>
                      <b>{expense.clientName || "Direct maintenance"}</b>
                      <small>
                        {expense.category === "Printing" ? "Banner printing" : expense.category}
                        {expense.description ? ` · ${expense.description}` : ""}
                        {expense.campaignId ? " · Campaign linked" : ""} ·{" "}
                        {expense.sizeEntries && expense.sizeEntries.length > 0
                          ? `${expense.sizeEntries
                              .map((entry) => `${entry.width}×${entry.height} ft${entry.count > 1 ? ` × ${entry.count}` : ""}${entry.rate !== undefined ? ` @ ${money(entry.rate)}` : ""}`)
                              .join(" + ")} (${expense.quantity || 0} sq ft)`
                          : expense.sizeWidth && expense.sizeHeight
                            ? `${expense.sizeWidth}×${expense.sizeHeight} ft${(expense.sizeCount ?? 1) > 1 ? ` × ${expense.sizeCount}` : ""} (${expense.quantity || 0} sq ft)`
                            : `${expense.quantity || 0} ${expense.unit || "units"}`}
                        {expense.sizeEntries?.some((entry) => entry.rate !== undefined)
                          ? ""
                          : expense.supplierCalcMode === "per_1000"
                            ? ` @ ${money(expense.supplierRate ?? expense.amount)} / 1,000`
                            : expense.supplierCalcMode === "total"
                              ? ` · Total ${money(expense.supplierRate ?? expense.amount)}`
                              : ` × ${money(expense.supplierRate ?? expense.amount)}`}
                        {expense.discount ? ` · Disc: ${money(expense.discount)}` : ""}
                      </small>
                    </span>
                    <b>{money(expense.amount)}</b>
                    <strong className={expenseProfit(expense) < 0 ? "op-loss" : "op-profit"}>
                      {money(expenseProfit(expense))} profit
                    </strong>
                    <span className="op-actions">
                      <button
                        title="Print bill"
                        onClick={() =>
                          setCustomPrint({
                            partyName: profile.supplierName,
                            phone: profile.phone,
                            address: profile.address,
                            records: [expense],
                          })
                        }
                      >
                        <Printer size={16} />
                      </button>
                      <button
                        title="Edit charge"
                        onClick={() => {
                          setEditingCharge(expense);
                          setChargeSupplier(null);
                        }}
                      >
                        <Pencil size={16} />
                      </button>
                      <button title="Delete charge" onClick={() => remove("businessExpenses", expense.id)}>
                        <Trash2 size={16} />
                      </button>
                    </span>
                  </div>
                ))}
                {profile.payments.map((payment) => (
                  <div className="is-payment" key={`payment-${payment.id}`}>
                    <time>{fmt(payment.date)}</time>
                    <span>
                      <b>Bulk payment ({payment.mode || "Cash"})</b>
                      <small>{payment.reference || payment.note || "Supplier account payment"}</small>
                    </span>
                    <b>{money(payment.amount)}</b>
                    <strong>Credit</strong>
                    <span className="op-actions">
                      <button
                        title="Print receipt"
                        onClick={() =>
                          setReceiptModal({
                            paidTo: profile.supplierName,
                            description: "Bulk supplier account payment",
                            payment,
                          })
                        }
                      >
                        <Printer size={16} />
                      </button>
                      <button
                        title="Delete bulk payment"
                        onClick={() => {
                          if (!window.confirm("Delete this bulk supplier payment?")) return;
                          setStore((current) => ({
                            ...current,
                            supplierPayments: (current.supplierPayments ?? []).filter((item) => item.id !== payment.id),
                          }));
                          notify("Bulk supplier payment deleted");
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </span>
                  </div>
                ))}
                {!profile.records.length && !profile.payments.length ? (
                  <p style={{ color: "#64748b", padding: "12px", textAlign: "center", margin: 0 }}>
                    No charges or bulk payments found for this supplier in the selected date range.
                  </p>
                ) : null}
              </div>
              )}
            </article>
            );
          })
        ) : (
          <div className="op-empty-state">
            <UserRound />
            <h2>No supplier profiles</h2>
            <p>{normalizedSearch ? "Try another search." : "Add a supplier profile to create the first card."}</p>
          </div>
        )}
      </section>

      {profileOpen && <SupplierProfileForm close={() => setProfileOpen(false)} save={saveProfile} />}
      {editingProfile && <SupplierProfileForm initialData={editingProfile} close={() => setEditingProfile(null)} save={saveProfile} />}
      {(chargeSupplier || editingCharge) && (
        <MaintenanceEntryForm
          supplierName={chargeSupplier ?? editingCharge?.paidTo}
          expense={editingCharge ?? undefined}
          store={store}
          close={() => {
            setChargeSupplier(null);
            setEditingCharge(null);
          }}
          save={(expense) => {
            setStore((current) => ({
              ...current,
              businessExpenses: editingCharge ? current.businessExpenses.map((item) => (item.id === expense.id ? expense : item)) : [...current.businessExpenses, expense],
            }));
            expandSupplier(expense.paidTo);
            setChargeSupplier(null);
            setEditingCharge(null);
            notify(editingCharge ? "Supplier charge updated" : "Supplier charge saved");
          }}
          saveMany={(expenses, openPrint) => {
            setStore((current) => {
              const baseId = nextId(current.businessExpenses);
              const normalized = expenses.map((item, idx) => ({ ...item, id: editingCharge ? item.id : baseId + idx }));
              return {
                ...current,
                businessExpenses: editingCharge
                  ? current.businessExpenses.map((item) => (item.id === normalized[0].id ? normalized[0] : item))
                  : [...current.businessExpenses, ...normalized],
              };
            });
            const supplier = expenses[0]?.paidTo ?? chargeSupplier ?? "";
            if (supplier) expandSupplier(supplier);
            if (openPrint && supplier) {
              const profileInfo = profiles.find((p) => p.supplierName.toLowerCase() === supplier.toLowerCase());
              setCustomPrint({
                partyName: profileInfo?.supplierName ?? supplier,
                phone: profileInfo?.phone,
                address: profileInfo?.address,
                records: expenses,
              });
            }
            setChargeSupplier(null);
            setEditingCharge(null);
            notify(
              editingCharge
                ? "Supplier charge updated"
                : expenses.length > 1
                  ? `${expenses.length} supplier bills saved`
                  : "Supplier charge saved",
            );
          }}
        />
      )}
      {selectedPaymentProfile && (
        <SupplierBulkPaymentModal
          supplierName={selectedPaymentProfile.supplierName}
          balance={selectedPaymentProfile.balance}
          close={() => setPaymentSupplier(null)}
          save={(date, paymentAmount, mode, reference, note) => {
            setStore((current) => {
              const supplierPayments = current.supplierPayments ?? [];
              return {
                ...current,
                supplierPayments: [
                  ...supplierPayments,
                  {
                    id: nextId(supplierPayments),
                    supplierName: selectedPaymentProfile.supplierName,
                    date,
                    amount: paymentAmount,
                    mode,
                    reference,
                    note,
                  },
                ],
              };
            });
            expandSupplier(selectedPaymentProfile.supplierName);
            setPaymentSupplier(null);
            notify("Bulk supplier payment saved");
          }}
        />
      )}
      {customPrint && (
        <WorkBillPrint
          store={store}
          partyName={customPrint.partyName}
          phone={customPrint.phone}
          address={customPrint.address}
          records={customPrint.records}
          close={() => setCustomPrint(null)}
        />
      )}
      {selectedPrintProfile && (
        <AscendingSupplierLedgerPrint
          store={store}
          supplierName={selectedPrintProfile.supplierName}
          phone={selectedPrintProfile.phone}
          address={selectedPrintProfile.address}
          from={from}
          to={to}
          records={selectedPrintProfile.records}
          payments={selectedPrintProfile.payments}
          close={() => setPrintSupplier(null)}
        />
      )}
      {receiptModal && (
        <MaintenancePaymentReceiptModal
          store={store}
          paidTo={receiptModal.paidTo}
          description={receiptModal.description}
          category={receiptModal.category}
          payment={receiptModal.payment}
          close={() => setReceiptModal(null)}
        />
      )}
    </>
  );
}
