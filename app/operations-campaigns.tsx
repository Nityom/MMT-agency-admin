"use client";

import { CalendarDays, Check, FileText, Plus, Printer, ReceiptText, Search, Trash2, X } from "lucide-react";
import type React from "react";
import { type FormEvent, useEffect, useState } from "react";
import {
  addDays,
  Bill,
  BillCharge,
  BillChargeCategory,
  CampaignBooking,
  CampaignVehiclePeriod,
  calculateBillTotal,
  campaignDurationMonths,
  ClientReceipt,
  FleetStore,
  inclusiveDays,
} from "./fleet-domain";
import {
  AttendanceCalendar,
  Button,
  FormField,
  Modal,
  Row,
  Status,
  Table,
} from "./operations-components";
import { PageHead } from "./operations-reports";
import {
  bookingEnd,
  bookingStatus,
  bookingVehicleLines,
  campaignChargeCategories,
  campaignSlotKey,
  campaignSlotPresentDays,
  findAllCampaignBills,
  findCampaignBillForRange,
  fmt,
  input,
  isoToday,
  money,
  nextId,
  vehiclePresentDays,
} from "./operations-utils";

type ChargeDraft = Omit<BillCharge, "id" | "amount">;
type VehiclePeriodDraft = Omit<CampaignVehiclePeriod, "id">;

export function CampaignBookingForm({
  store,
  booking,
  mode = "edit",
  close,
  save,
}: {
  store: FleetStore;
  booking?: CampaignBooking | null;
  mode?: "edit" | "renew" | "extend";
  close: () => void;
  save: (booking: CampaignBooking) => void;
}) {
  const initialMonth = booking?.month ?? isoToday().slice(0, 7);
  const initialStartDate = booking?.startDate ?? `${initialMonth}-01`;
  const initialEndDate =
    booking?.endDate ??
    `${initialMonth}-${new Date(Number(initialMonth.slice(0, 4)), Number(initialMonth.slice(5, 7)), 0).getDate()}`;
  const clientById = booking?.clientId
    ? store.clients.find((c) => c.id === booking.clientId)
    : undefined;

  const clientByFirm = booking?.client?.firmName
    ? store.clients.find(
        (c) =>
          c.firmName.trim().toLowerCase() ===
          booking.client.firmName.trim().toLowerCase(),
      )
    : undefined;

  const cleanBookingMobile = (booking?.client?.mobile ?? "").replace(/\D/g, "");
  const clientByMobile = cleanBookingMobile.length >= 5
    ? store.clients.find((c) => {
        const m = (c.mobile ?? "").replace(/\D/g, "");
        const a = (c.alternatePhone ?? "").replace(/\D/g, "");
        return (m && (m === cleanBookingMobile || cleanBookingMobile.endsWith(m) || m.endsWith(cleanBookingMobile))) ||
               (a && (a === cleanBookingMobile || cleanBookingMobile.endsWith(a) || a.endsWith(cleanBookingMobile)));
      })
    : undefined;

  const matchedBookingClient = clientById ?? clientByFirm ?? clientByMobile;

  const [clientId, setClientId] = useState(
    matchedBookingClient?.id ??
      booking?.clientId ??
      0,
  );
  const [clientQuery, setClientQuery] = useState("");
  const [campaignClientName, setCampaignClientName] = useState(
    booking?.client.firmName ??
      matchedBookingClient?.firmName ??
      "",
  );
  const [clientResultLimit, setClientResultLimit] = useState(100);
  const [campaignStartDate, setCampaignStartDate] = useState(initialStartDate);
  const [campaignEndDate, setCampaignEndDate] = useState(initialEndDate);
  const [facilities, setFacilities] = useState<ChargeDraft[]>(
    booking?.facilities.map(({ category, description, quantity, rate }) => ({
      category,
      description,
      quantity,
      rate,
    })) ?? [],
  );
  const [vehiclePeriods, setVehiclePeriods] = useState<VehiclePeriodDraft[]>(
    booking?.vehiclePeriods ?? [
      {
        type: "Rickshaw",
        vehicleIds: [],
        startDate: initialStartDate,
        endDate: initialEndDate,
        quantity: 1,
        dailyRate: 0,
      },
    ],
  );
  const [formError, setFormError] = useState("");
  const client =
    store.clients.find((item) => item.id === clientId) ??
    matchedBookingClient ??
    (booking
      ? {
          id: booking.clientId || 0,
          firmName: campaignClientName || booking.client.firmName,
          ownerName: booking.client.ownerName || "",
          address: booking.client.address || "",
          mobile: booking.client.mobile || "",
          email: booking.client.email || "",
          categories: [],
          status: "Active" as const,
        }
      : undefined);
  const normalizedClientQuery = clientQuery.trim().toLowerCase();
  const cleanDigits = clientQuery.replace(/\D/g, "");
  const matchingClients = store.clients
    .filter((item) => item.status === "Active" || item.id === booking?.clientId || (!normalizedClientQuery && item.id === clientId))
    .filter((item) => {
      if (!normalizedClientQuery) return true;
      const textMatch = `${item.firmName} ${item.ownerName} ${item.mobile} ${item.alternatePhone ?? ""}`
        .toLowerCase()
        .includes(normalizedClientQuery);
      if (textMatch) return true;
      if (cleanDigits.length >= 5) {
        const m = (item.mobile ?? "").replace(/\D/g, "");
        const a = (item.alternatePhone ?? "").replace(/\D/g, "");
        return (m && (m.includes(cleanDigits) || cleanDigits.includes(m))) ||
               (a && (a.includes(cleanDigits) || cleanDigits.includes(a)));
      }
      return false;
    });
  const rawMatches = matchingClients.slice(0, clientResultLimit);
  const selectedStoreClient = store.clients.find((item) => item.id === clientId);
  const clientMatches = !normalizedClientQuery && selectedStoreClient && !rawMatches.some((item) => item.id === selectedStoreClient.id)
    ? [selectedStoreClient, ...rawMatches]
    : rawMatches;
  const updateFacility = (index: number, patch: Partial<ChargeDraft>) =>
    setFacilities((current) =>
      current.map((facility, itemIndex) =>
        itemIndex === index ? { ...facility, ...patch } : facility,
      ),
    );
  const updateVehiclePeriod = (
    index: number,
    patch: Partial<VehiclePeriodDraft>,
  ) =>
    setVehiclePeriods((current) =>
      current.map((period, itemIndex) =>
        itemIndex === index ? { ...period, ...patch } : period,
      ),
    );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const finalClient =
      store.clients.find((item) => item.id === clientId) ??
      clientByFirm ??
      (campaignClientName
        ? store.clients.find(
            (item) =>
              item.firmName.trim().toLowerCase() ===
              campaignClientName.trim().toLowerCase(),
          )
        : undefined) ??
      client;
    if (!finalClient) return;
    const finalClientId = finalClient.id || clientId;
    const startDate = input(data, "startDate"),
      endDate = input(data, "endDate"),
      stoppedAt = input(data, "stoppedAt");
    if (endDate < startDate || (stoppedAt && stoppedAt < startDate)) {
      const field = event.currentTarget.elements.namedItem(
        endDate < startDate ? "endDate" : "stoppedAt",
      ) as HTMLInputElement;
      field.setCustomValidity(
        "Date must be on or after the campaign start date.",
      );
      field.reportValidity();
      return;
    }
    if (
      !vehiclePeriods.length ||
      vehiclePeriods.some(
        (period) =>
          period.endDate < period.startDate ||
          period.startDate < startDate ||
          period.endDate > endDate ||
          period.quantity < 1 ||
          period.dailyRate < 0,
      )
    ) {
      setFormError(
        "Each interval must be within the campaign dates and include at least one vehicle slot.",
      );
      return;
    }
    save({
      id: booking?.id ?? nextId(store.campaignBookings),
      month: input(data, "month"),
      clientId: finalClientId,
      client: {
        firmName: campaignClientName.trim() || finalClient.firmName,
        ownerName: finalClient.ownerName,
        address: finalClient.address,
        mobile: finalClient.mobile,
        email: finalClient.email,
      },
      startDate,
      endDate,
      vehiclePeriods: vehiclePeriods.map((period, index) => ({
        ...period,
        id: index + 1,
        vehicleIds: [],
      })),
      facilities: facilities.map((facility, index) => ({
        ...facility,
        id: index + 1,
      })),
      ...(stoppedAt ? { stoppedAt } : {}),
      ...(booking?.generatedBillId
        ? { generatedBillId: booking.generatedBillId }
        : {}),
    });
  };
  return (
    <Modal
      title={
        mode === "renew"
          ? "New campaign"
          : mode === "extend"
            ? "Extend campaign (new record)"
            : booking
              ? "Edit campaign booking"
              : "New monthly campaign booking"
      }
      close={close}
    >
      <form className="op-form op-campaign-form" onSubmit={submit}>
        <div className="op-form-grid">
          <FormField
            label="Booking month"
            name="month"
            type="month"
            defaultValue={initialMonth}
            required
          />
          <label className="op-field">
            <span>Find existing client</span>
            <input
              value={clientQuery}
              placeholder="Search client name or phone number"
              onChange={(event) => {
                setClientQuery(event.target.value);
                setClientResultLimit(100);
              }}
            />
          </label>
        </div>
        <label className="op-field">
          <span>
            Existing client ({matchingClients.length.toLocaleString("en-IN")}{" "}
            matches)
          </span>
          <select
            value={
              clientMatches.some((item) => item.id === clientId) ? clientId : ""
            }
            onChange={(event) => {
              const nextClientId = Number(event.target.value);
              setClientId(nextClientId);
              const selected = store.clients.find((item) => item.id === nextClientId);
              if (selected) {
                setCampaignClientName(selected.firmName);
              } else {
                setCampaignClientName("");
              }
            }}
            required
          >
            <option value="">
              {matchingClients.length
                ? `Select client (${matchingClients.length} matches)`
                : "Select client"}
            </option>
            {clientMatches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.firmName}
                {item.ownerName ? ` · ${item.ownerName}` : ""}
                {item.mobile ? ` · ${item.mobile}` : ""}
              </option>
            ))}
          </select>
        </label>
        {clientMatches.length < matchingClients.length && (
          <Button
            secondary
            onClick={() => setClientResultLimit((current) => current + 100)}
          >
            Show 100 more clients (
            {(matchingClients.length - clientMatches.length).toLocaleString(
              "en-IN",
            )}{" "}
            remaining)
          </Button>
        )}
        {client && (
          <section className="op-client-prefill">
            <label className="op-field">
              <span>Campaign client name</span>
              <input
                value={campaignClientName}
                onChange={(event) => setCampaignClientName(event.target.value)}
                required
              />
            </label>
            <span>
              {client.ownerName} · {client.mobile}
            </span>
            <span>{client.address}</span>
            <small>
              {client.email || "No email"} ·{" "}
              {client.categories.join(", ") || "No category selected"}
            </small>
          </section>
        )}
        <div className="op-form-grid">
          <label className="op-field">
            <span>Tentative start date</span>
            <input
              name="startDate"
              type="date"
              value={campaignStartDate}
              onChange={(event) => {
                const nextDate = event.target.value;
                setVehiclePeriods((current) =>
                  current.map((period) =>
                    period.startDate === campaignStartDate
                      ? { ...period, startDate: nextDate }
                      : period,
                  ),
                );
                setCampaignStartDate(nextDate);
              }}
              required
            />
          </label>
          <label className="op-field">
            <span>Tentative end date</span>
            <input
              name="endDate"
              type="date"
              value={campaignEndDate}
              onChange={(event) => {
                const nextDate = event.target.value;
                setVehiclePeriods((current) =>
                  current.map((period) =>
                    period.endDate === campaignEndDate
                      ? { ...period, endDate: nextDate }
                      : period,
                  ),
                );
                setCampaignEndDate(nextDate);
              }}
              required
            />
          </label>
        </div>
        <div className="op-section-title">
          <h2>Vehicle time intervals</h2>
          <Button
            secondary
            onClick={() =>
              setVehiclePeriods((current) => [
                ...current,
                {
                  type: "Rickshaw",
                  vehicleIds: [],
                  startDate: campaignStartDate,
                  endDate: campaignEndDate,
                  quantity: 1,
                  dailyRate: 0,
                },
              ])
            }
          >
            <Plus size={16} />
            Add interval
          </Button>
        </div>
        {vehiclePeriods.map((period, index) => (
          <div className="op-vehicle-period" key={index}>
            <label>
              <span>Vehicle type</span>
              <select
                value={period.type}
                onChange={(event) =>
                  updateVehiclePeriod(index, {
                    type: event.target.value as CampaignVehiclePeriod["type"],
                    vehicleIds: [],
                  })
                }
              >
                <option>Rickshaw</option>
                <option>E-rickshaw</option>
              </select>
            </label>
            <label>
              <span>Quantity</span>
              <input
                type="number"
                min="1"
                value={period.quantity}
                onChange={(event) =>
                  updateVehiclePeriod(index, {
                    quantity: Math.max(1, Number(event.target.value)),
                  })
                }
              />
            </label>
            <label>
              <span>From</span>
              <input
                type="date"
                value={period.startDate}
                onChange={(event) =>
                  updateVehiclePeriod(index, { startDate: event.target.value })
                }
              />
            </label>
            <label>
              <span>To</span>
              <input
                type="date"
                value={period.endDate}
                onChange={(event) =>
                  updateVehiclePeriod(index, { endDate: event.target.value })
                }
              />
            </label>
            <label>
              <span>Rate / day</span>
              <input
                type="number"
                min="0"
                value={period.dailyRate}
                onChange={(event) =>
                  updateVehiclePeriod(index, {
                    dailyRate: Number(event.target.value),
                  })
                }
              />
            </label>
            <button
              type="button"
              title="Remove interval"
              onClick={() =>
                setVehiclePeriods((current) =>
                  current.filter((_, itemIndex) => itemIndex !== index),
                )
              }
            >
              <Trash2 size={16} />
            </button>
            <small>
              {inclusiveDays(period.startDate, period.endDate)} days ·{" "}
              {period.quantity} {period.type} slots · Estimated{" "}
              {money(
                inclusiveDays(period.startDate, period.endDate) *
                  period.quantity *
                  period.dailyRate,
              )}
            </small>
          </div>
        ))}
        {formError && <p className="op-form-error">{formError}</p>}
        <div className="op-section-title">
          <h2>Other facilities</h2>
          <Button
            secondary
            onClick={() =>
              setFacilities((current) => [
                ...current,
                {
                  category: "Banner / printing",
                  description: "",
                  quantity: 1,
                  rate: 0,
                },
              ])
            }
          >
            <Plus size={16} />
            Facility
          </Button>
        </div>
        {facilities.map((facility, index) => (
          <div className="op-charge-editor" key={index}>
            <select
              value={facility.category}
              onChange={(event) =>
                updateFacility(index, {
                  category: event.target.value as BillChargeCategory,
                })
              }
            >
              {campaignChargeCategories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
            <input
              placeholder="Size or agreed details"
              value={facility.description}
              onChange={(event) =>
                updateFacility(index, { description: event.target.value })
              }
            />
            <input
              aria-label="Quantity"
              type="number"
              min="0"
              value={facility.quantity}
              onChange={(event) =>
                updateFacility(index, { quantity: Number(event.target.value) })
              }
            />
            <input
              aria-label="Rate"
              type="number"
              min="0"
              value={facility.rate}
              onChange={(event) =>
                updateFacility(index, { rate: Number(event.target.value) })
              }
            />
            <b>{money(facility.quantity * facility.rate)}</b>
            <button
              type="button"
              title="Remove facility"
              onClick={() =>
                setFacilities((current) =>
                  current.filter((_, itemIndex) => itemIndex !== index),
                )
              }
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        {booking && (
          <FormField
            label="Scheduled stop date (optional)"
            name="stoppedAt"
            type="date"
            defaultValue={booking.stoppedAt}
          />
        )}
        <footer>
          <Button secondary onClick={close}>
            Cancel
          </Button>
          <Button type="submit">
            <Check size={17} />
            {mode === "edit" ? "Save booking" : "Create new campaign record"}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}

function LegacyCampaignBookingCard({
  store,
  booking,
  edit,
  renew,
  extend,
  deleteBooking,
  stop,
  generateBill,
  viewBill,
  generateReceipt,
  viewReceipt,
}: {
  store: FleetStore;
  booking: CampaignBooking;
  edit: () => void;
  renew: () => void;
  extend: () => void;
  deleteBooking: () => void;
  stop: () => void;
  generateBill: () => void;
  viewBill?: (bill: Bill) => void;
  generateReceipt?: (clientId: number) => void;
  viewReceipt?: (receipt: ClientReceipt) => void;
}) {
  const status = bookingStatus(booking, store),
    isOngoing =
      !booking.stoppedAt &&
      isoToday() >= booking.startDate &&
      isoToday() <= bookingEnd(booking),
    totalDays = inclusiveDays(booking.startDate, bookingEnd(booking));
  const vehicleLines = bookingVehicleLines(
    store,
    booking,
    isoToday() < bookingEnd(booking) ? isoToday() : bookingEnd(booking),
  );
  const totalPresentDays = vehicleLines.reduce(
    (sum, line) => sum + line.advertisementDays,
    0,
  );
  const totalVehicleDays = vehicleLines.reduce(
    (sum, line) => sum + line.bookedDays,
    0,
  );
  const estimateCharges: BillCharge[] = booking.facilities.map((facility) => ({
    ...facility,
    amount: facility.quantity * facility.rate,
  }));
  const estimate = calculateBillTotal(vehicleLines, estimateCharges);
  return (
    <article>
      <header>
        <div>
          <small>
            {new Date(`${(booking.startDate ? booking.startDate.slice(0, 7) : booking.month)}-01T00:00:00`).toLocaleDateString(
              "en-IN",
              { month: "long", year: "numeric" },
            )}
          </small>
          <h2>{booking.client.firmName}</h2>
          <p>
            {booking.client.ownerName} · {booking.client.mobile}
          </p>
        </div>
        <Status>{status}</Status>
      </header>
      <section className="op-campaign-facts">
        <p>
          <span>Campaign period</span>
          <b>
            {fmt(booking.startDate)} to {fmt(bookingEnd(booking))}
          </b>
          {booking.stoppedAt && (
            <small>Scheduled/actual stop: {fmt(booking.stoppedAt)}</small>
          )}
        </p>
        <p>
          <span>Vehicle attendance</span>
          <b>
            {totalPresentDays}/{totalVehicleDays || totalDays} vehicle-days
            Present
          </b>
          <small>Recorded independently in Vehicles</small>
        </p>
        <p>
          <span>Bill from attendance</span>
          <b>{money(estimate)}</b>
          <small>{booking.facilities.length} other facilities</small>
        </p>
      </section>
      <section className="op-period-list">
        {booking.vehiclePeriods.flatMap((period) => {
          const effectiveEnd = [
            period.endDate,
            bookingEnd(booking),
            isoToday(),
          ].sort()[0];
          return period.vehicleIds.map((vehicleId) => {
            const vehicle = store.vehicles.find(
                (item) => item.id === vehicleId,
              ),
              periodDays =
                effectiveEnd < period.startDate
                  ? 0
                  : inclusiveDays(period.startDate, effectiveEnd),
              presentDays =
                effectiveEnd < period.startDate
                  ? 0
                  : vehiclePresentDays(
                      store,
                      vehicleId,
                      period.startDate,
                      effectiveEnd,
                    );
            return (
              <div key={`${period.id}-${vehicleId}`}>
                <b>{vehicle?.number ?? period.type}</b>
                <span>
                  {fmt(period.startDate)} to {fmt(effectiveEnd)}
                </span>
                <span>
                  {presentDays}/{periodDays} days Present
                </span>
                <strong>{money(presentDays * period.dailyRate)}</strong>
                <small>
                  {period.type} · {money(period.dailyRate)} per present day
                </small>
              </div>
            );
          });
        })}
      </section>
      {(() => {
        const campaignBills = findAllCampaignBills(store, booking);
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
        const clientReceipts = (store.receipts ?? []).filter(
          (r) =>
            r.clientId === actualClientId ||
            (booking.client?.firmName &&
              r.client?.firmName?.trim().toLowerCase() ===
                booking.client.firmName.trim().toLowerCase()),
        );
        return (
          <>
            {campaignBills.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", margin: "10px 0 14px", padding: "9px 12px", borderRadius: "6px", background: "#edf5f1", border: "1px solid #c9e0d6" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#195f4b" }}>
                  {campaignBills.length === 1 ? "Generated Bill:" : `Generated Bills (${campaignBills.length}):`}
                </span>
                {campaignBills.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => viewBill ? viewBill(b) : generateBill()}
                    style={{
                      border: "1px solid #195f4b",
                      borderRadius: "5px",
                      padding: "4px 9px",
                      background: "white",
                      color: "#195f4b",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                    title={`Click to view invoice INV-${String(b.number).padStart(4, "0")}`}
                  >
                    <FileText size={13} />
                    INV-{String(b.number).padStart(4, "0")} ({money(b.total)})
                  </button>
                ))}
              </div>
            )}
            {clientReceipts.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "8px",
                  margin: "6px 0 14px",
                  padding: "9px 12px",
                  borderRadius: "6px",
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                }}
              >
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#166534",
                  }}
                >
                  {clientReceipts.length === 1 ? "Receipt:" : `Receipts (${clientReceipts.length}):`}
                </span>
                {clientReceipts.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => viewReceipt?.(r)}
                    style={{
                      border: "1px solid #16a34a",
                      borderRadius: "5px",
                      padding: "4px 9px",
                      background: "white",
                      color: "#15803d",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                    title={`Click to view receipt REC-${String(r.number).padStart(4, "0")} (${money(r.amount)}) - ${r.status}`}
                  >
                    <ReceiptText size={13} />
                    REC-{String(r.number).padStart(4, "0")} ({money(r.amount)})
                    {r.status === "Billed" ? (
                      <span style={{ fontSize: "10px", color: "#64748b", fontWeight: 500 }}>
                        (Billed{r.billNumber ? ` on INV-${String(r.billNumber).padStart(4, "0")}` : ""})
                      </span>
                    ) : (
                      <span style={{ fontSize: "10px", color: "#16a34a", fontWeight: 600 }}>
                        (Unbilled)
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <footer>
              <Button secondary onClick={edit}>
                Edit campaign
              </Button>
              <Button secondary onClick={renew}>
                New campaign
              </Button>
              <Button secondary onClick={extend}>
                Extend campaign
              </Button>
              <Button secondary onClick={deleteBooking}>
                Delete campaign
              </Button>
              {isOngoing && (
                <Button secondary onClick={stop}>
                  Stop now
                </Button>
              )}
              {generateReceipt && (
                <Button secondary onClick={() => generateReceipt(actualClientId)}>
                  <ReceiptText size={16} />
                  Generate receipt
                </Button>
              )}
              {clientReceipts.length > 0 && viewReceipt && (
                <Button
                  secondary
                  onClick={() => {
                    viewReceipt(clientReceipts[clientReceipts.length - 1]);
                  }}
                >
                  <ReceiptText size={16} />
                  {clientReceipts.length === 1
                    ? "View receipt"
                    : `View receipts (${clientReceipts.length})`}
                </Button>
              )}
              {status !== "Scheduled" && (
                <Button onClick={generateBill}>
                  <FileText size={17} />
                  {campaignBills.length > 0
                    ? `Generate / manage bills (${campaignBills.length})`
                    : status === "Active"
                      ? "Generate bill to date"
                      : "Generate final bill"}
                </Button>
              )}
            </footer>
          </>
        );
      })()}
    </article>
  );
}

function CampaignSlotCardContent({
  store,
  booking,
  edit,
  renew,
  extend,
  deleteBooking,
  stop,
  generateBill,
  viewBill,
  generateReceipt,
  viewReceipt,
}: {
  store: FleetStore;
  booking: CampaignBooking;
  edit: () => void;
  renew: () => void;
  extend: () => void;
  deleteBooking: () => void;
  stop: () => void;
  generateBill: () => void;
  viewBill?: (bill: Bill) => void;
  generateReceipt?: (clientId: number) => void;
  viewReceipt?: (receipt: ClientReceipt) => void;
}) {
  if (booking.vehiclePeriods.some((period) => period.quantity < 1))
    return (
      <LegacyCampaignBookingCard
        store={store}
        booking={booking}
        edit={edit}
        renew={renew}
        extend={extend}
        deleteBooking={deleteBooking}
        stop={stop}
        generateBill={generateBill}
        viewBill={viewBill}
        generateReceipt={generateReceipt}
        viewReceipt={viewReceipt}
      />
    );
  const status = bookingStatus(booking, store);
  const isOngoing =
    !booking.stoppedAt &&
    isoToday() >= booking.startDate &&
    isoToday() <= bookingEnd(booking);
  const vehicleLines = bookingVehicleLines(
    store,
    booking,
    isOngoing ? isoToday() : bookingEnd(booking),
  );
  const totalDays = inclusiveDays(booking.startDate, bookingEnd(booking)),
    presentDays = vehicleLines.reduce(
      (sum, line) => sum + line.advertisementDays,
      0,
    ),
    contractedDays = booking.vehiclePeriods.reduce(
      (sum, period) =>
        sum +
        period.quantity *
          inclusiveDays(
            period.startDate,
            [period.endDate, bookingEnd(booking)].sort()[0],
          ),
      0,
    );
  const estimateCharges: BillCharge[] = booking.facilities.map((facility) => ({
    ...facility,
    amount: facility.quantity * facility.rate,
  }));
  return (
    <article className="op-campaign-card">
      <header>
        <div>
          <small>{booking.startDate ? booking.startDate.slice(0, 7) : booking.month}</small>
          <h2>{booking.client.firmName}</h2>
          <p>{booking.client.ownerName ? `${booking.client.ownerName} · ` : ""}{booking.client.mobile}</p>
        </div>
        <Status>{status}</Status>
      </header>
      <div className="op-campaign-facts">
        <p>
          <span>Campaign period</span>
          <b>
            {fmt(booking.startDate)} to {fmt(bookingEnd(booking))}
          </b>
        </p>
        <p>
          <span>Campaign attendance</span>
          <b>
            {presentDays}/{contractedDays} slot-days Present
          </b>
          <small>Recorded by wing and vehicle type</small>
        </p>
        <p>
          <span>Bill from attendance</span>
          <b>{money(calculateBillTotal(vehicleLines, estimateCharges))}</b>
          <small>{booking.facilities.length} other facilities</small>
        </p>
      </div>
      <section className="op-period-list">
        {booking.vehiclePeriods.flatMap((period) => {
          const effectiveEnd = [
              period.endDate,
              bookingEnd(booking),
              booking.stoppedAt ?? isoToday(),
            ].sort()[0],
            periodDays =
              effectiveEnd < period.startDate
                ? 0
                : inclusiveDays(period.startDate, effectiveEnd);
          return Array.from({ length: period.quantity }, (_, slotIndex) => {
            const presentDays =
              effectiveEnd < period.startDate
                ? 0
                : campaignSlotPresentDays(
                    store,
                    booking.id,
                    period.id,
                    slotIndex,
                    period.startDate,
                    effectiveEnd,
                    period.vehicleIds[slotIndex],
                  );
            return (
              <div key={campaignSlotKey(booking.id, period.id, slotIndex)}>
                <b>
                  {period.type} {slotIndex + 1}
                </b>
                <span>
                  {fmt(period.startDate)} to {fmt(effectiveEnd)}
                </span>
                <span>
                  {presentDays}/{periodDays} days Present
                </span>
                <strong>{money(presentDays * period.dailyRate)}</strong>
                <small>
                  {period.type} · {money(period.dailyRate)} per present day
                </small>
              </div>
            );
          });
        })}
      </section>
      {(() => {
        const campaignBills = findAllCampaignBills(store, booking);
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
        const clientReceipts = (store.receipts ?? []).filter(
          (r) =>
            r.clientId === actualClientId ||
            (booking.client?.firmName &&
              r.client?.firmName?.trim().toLowerCase() ===
                booking.client.firmName.trim().toLowerCase()),
        );
        return (
          <>
            {campaignBills.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", margin: "10px 0 14px", padding: "9px 12px", borderRadius: "6px", background: "#edf5f1", border: "1px solid #c9e0d6" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#195f4b" }}>
                  {campaignBills.length === 1 ? "Generated Bill:" : `Generated Bills (${campaignBills.length}):`}
                </span>
                {campaignBills.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => viewBill ? viewBill(b) : generateBill()}
                    style={{
                      border: "1px solid #195f4b",
                      borderRadius: "5px",
                      padding: "4px 9px",
                      background: "white",
                      color: "#195f4b",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                    title={`Click to view invoice INV-${String(b.number).padStart(4, "0")}`}
                  >
                    <FileText size={13} />
                    INV-{String(b.number).padStart(4, "0")} ({money(b.total)})
                  </button>
                ))}
              </div>
            )}
            {clientReceipts.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "8px",
                  margin: "6px 0 14px",
                  padding: "9px 12px",
                  borderRadius: "6px",
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                }}
              >
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#166534",
                  }}
                >
                  {clientReceipts.length === 1 ? "Receipt:" : `Receipts (${clientReceipts.length}):`}
                </span>
                {clientReceipts.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => viewReceipt?.(r)}
                    style={{
                      border: "1px solid #16a34a",
                      borderRadius: "5px",
                      padding: "4px 9px",
                      background: "white",
                      color: "#15803d",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                    title={`Click to view receipt REC-${String(r.number).padStart(4, "0")} (${money(r.amount)}) - ${r.status}`}
                  >
                    <ReceiptText size={13} />
                    REC-{String(r.number).padStart(4, "0")} ({money(r.amount)})
                    {r.status === "Billed" ? (
                      <span style={{ fontSize: "10px", color: "#64748b", fontWeight: 500 }}>
                        (Billed{r.billNumber ? ` on INV-${String(r.billNumber).padStart(4, "0")}` : ""})
                      </span>
                    ) : (
                      <span style={{ fontSize: "10px", color: "#16a34a", fontWeight: 600 }}>
                        (Unbilled)
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <footer>
              <Button secondary onClick={edit}>
                Edit campaign
              </Button>
              <Button secondary onClick={renew}>
                New campaign
              </Button>
              <Button secondary onClick={extend}>
                Extend campaign
              </Button>
              <Button secondary onClick={deleteBooking}>
                Delete campaign
              </Button>
              {isOngoing && (
                <Button secondary onClick={stop}>
                  Stop now
                </Button>
              )}
              {generateReceipt && (
                <Button secondary onClick={() => generateReceipt(actualClientId)}>
                  <ReceiptText size={16} />
                  Generate receipt
                </Button>
              )}
              {clientReceipts.length > 0 && viewReceipt && (
                <Button
                  secondary
                  onClick={() => {
                    viewReceipt(clientReceipts[clientReceipts.length - 1]);
                  }}
                >
                  <ReceiptText size={16} />
                  {clientReceipts.length === 1
                    ? "View receipt"
                    : `View receipts (${clientReceipts.length})`}
                </Button>
              )}
              {status !== "Scheduled" && (
                <Button onClick={generateBill}>
                  <FileText size={17} />
                  {campaignBills.length > 0
                    ? `Generate / manage bills (${campaignBills.length})`
                    : status === "Active"
                      ? "Generate bill to date"
                      : "Generate final bill"}
                </Button>
              )}
            </footer>
          </>
        );
      })()}
    </article>
  );
}

export function CampaignSlotCard({
  store,
  booking,
  edit,
  renew,
  extend,
  deleteBooking,
  stop,
  generateBill,
  viewBill,
  generateReceipt,
  viewReceipt,
}: {
  store: FleetStore;
  booking: CampaignBooking;
  edit: () => void;
  renew: () => void;
  extend: () => void;
  deleteBooking: () => void;
  stop: () => void;
  generateBill: () => void;
  viewBill?: (bill: Bill) => void;
  generateReceipt?: (clientId: number) => void;
  viewReceipt?: (receipt: ClientReceipt) => void;
}) {
  const printQuotation = () =>
    window.dispatchEvent(
      new CustomEvent<number>("fleetflow:campaign-quotation", {
        detail: booking.id,
      }),
    );
  return (
    <div className="op-campaign-with-quotation">
      <CampaignSlotCardContent
        store={store}
        booking={booking}
        edit={edit}
        renew={renew}
        extend={extend}
        deleteBooking={deleteBooking}
        stop={stop}
        generateBill={generateBill}
        viewBill={viewBill}
        generateReceipt={generateReceipt}
        viewReceipt={viewReceipt}
      />
      <div className="op-campaign-quotation-action">
        <Button secondary onClick={printQuotation}>
          <Printer size={17} />
          Print quotation
        </Button>
      </div>
    </div>
  );
}

export function CampaignAttendanceReportModal({
  store,
  close,
  initialDate,
}: {
  store: FleetStore;
  close: () => void;
  initialDate: string;
}) {
  const [reportFrom, setReportFrom] = useState(initialDate);
  const [reportTo, setReportTo] = useState(initialDate);
  const [reportSearch, setReportSearch] = useState("");

  const reportCampaigns = Array.from(
    store.campaignBookings
      .filter((b) => {
      const end = bookingEnd(b);
      const overlaps = b.startDate <= reportTo && end >= reportFrom;
      if (!overlaps) return false;
      return true;
      })
      .reduce((groups, booking) => {
        const key = booking.clientId
          ? `id:${booking.clientId}`
          : `name:${booking.client.firmName.trim().toLowerCase()}`;
        const group = groups.get(key) ?? [];
        group.push(booking);
        groups.set(key, group);
        return groups;
      }, new Map<string, CampaignBooking[]>())
      .entries(),
  )
    .map(([key, bookings]) => {
      const first = bookings[0];
      const q = reportSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        bookings.some((booking) =>
          `${booking.client.firmName} ${booking.client.ownerName || ""} ${booking.client.mobile} ${bookingStatus(booking, store)}`
            .toLowerCase()
            .includes(q),
        );
      if (!matchesSearch) return null;
      return {
        key,
        bookings,
        client: first.client,
        startDate: bookings.map((booking) => booking.startDate).sort()[0],
        endDate: bookings.map((booking) => bookingEnd(booking)).sort().at(-1) ?? first.endDate,
      };
    })
    .filter((group): group is NonNullable<typeof group> => Boolean(group))
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  return (
    <Modal title="Campaign Attendance Report" close={close}>
      <div className="op-campaign-report-dialog" style={{ padding: "20px", display: "grid", gap: "14px" }}>
        <div className="op-toolbar" style={{ margin: 0, padding: 0, flexWrap: "wrap", gap: "10px" }}>
          <label className="op-field" style={{ margin: 0 }}>
            <span>From</span>
            <input
              type="date"
              value={reportFrom}
              onChange={(e) => setReportFrom(e.target.value)}
            />
          </label>
          <label className="op-field" style={{ margin: 0 }}>
            <span>To</span>
            <input
              type="date"
              value={reportTo}
              onChange={(e) => setReportTo(e.target.value)}
            />
          </label>
          <label className="op-search" style={{ minWidth: "220px", margin: 0 }}>
            <Search />
            <input
              placeholder="Search client or campaign"
              value={reportSearch}
              onChange={(e) => setReportSearch(e.target.value)}
            />
          </label>
        </div>

        {reportCampaigns.length ? (
          <Table
            headers={[
              "Client / Campaign",
              "Vehicles / Slots",
              "Status",
              "Present days",
              "Absent days",
              "Total days",
            ]}
          >
            {reportCampaigns.map((group) => {
              const status = group.bookings.some((booking) => bookingStatus(booking, store) === "Active")
                ? "Active"
                : bookingStatus(group.bookings[0], store);
              let presentSlots = 0;
              let totalSlots = 0;

              group.bookings.forEach((booking) => {
                const start = booking.startDate > reportFrom ? booking.startDate : reportFrom;
                const end = bookingEnd(booking) < reportTo ? bookingEnd(booking) : reportTo;
                if (end < start) return;
                const days = Array.from(
                  { length: inclusiveDays(start, end) },
                  (_, offset) => addDays(start, offset),
                );
                days.forEach((d) => {
                  booking.vehiclePeriods
                    .filter((period) => period.startDate <= d && period.endDate >= d)
                    .forEach((period) => {
                      for (let slotIndex = 0; slotIndex < period.quantity; slotIndex++) {
                        const attendanceKey = campaignSlotKey(booking.id, period.id, slotIndex);
                        const val =
                          store.campaignAttendance[d]?.[attendanceKey] ??
                          (period.vehicleIds[slotIndex]
                            ? store.vehicleAttendance[d]?.[period.vehicleIds[slotIndex]]
                            : undefined);
                        totalSlots += 1;
                        if (val === true) presentSlots += 1;
                      }
                    });
                });
              });

              const absentSlots = totalSlots - presentSlots;

              return (
                <Row key={`modal-campaign-report-${group.key}`}>
                  <b>
                    {group.client.firmName}
                    <small>
                      {fmt(group.startDate)} to {fmt(group.endDate)}
                      {group.client.ownerName ? ` · ${group.client.ownerName}` : ""}
                    </small>
                  </b>
                  <span>
                    {Array.from(new Set(group.bookings.flatMap((booking) =>
                      booking.vehiclePeriods.map((period) => `${period.quantity} ${period.type}`),
                    ))).join(", ")}
                  </span>
                  <Status>{status}</Status>
                  <strong style={{ color: "#1f6a53" }}>{presentSlots} days</strong>
                  <strong style={{ color: absentSlots > 0 ? "#a13e34" : "#687670" }}>
                    {absentSlots} days
                  </strong>
                  <span>{totalSlots} days</span>
                </Row>
              );
            })}
          </Table>
        ) : (
          <div className="op-empty-state">
            <CalendarDays />
            <h2>No campaign attendance records found</h2>
            <p>Try adjusting your date range or search query.</p>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "6px" }}>
          <Button secondary onClick={close}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function CampaignAttendanceView({
  store,
  setStore,
  notify,
}: {
  store: FleetStore;
  setStore: React.Dispatch<React.SetStateAction<FleetStore>>;
  notify: (message: string) => void;
}) {
  const [date, setDate] = useState(isoToday());
  const [draft, setDraft] = useState<Record<string, boolean>>(() => ({
    ...(store.campaignAttendance[isoToday()] ?? {}),
  }));
  const [dirty, setDirty] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  const historicalBookings = (targetDate: string): CampaignBooking[] => {
    const recovered = new Map<number, CampaignBooking>();
    store.bills.forEach((bill) => {
      bill.vehicleLines.forEach((line) => {
        if (
          line.vehicleId >= 0 ||
          line.startDate > targetDate ||
          line.endDate < targetDate
        ) return;
        const encodedId = Math.abs(line.vehicleId);
        const bookingId = Math.floor(encodedId / 10000);
        const periodId = Math.floor(encodedId / 100) % 100;
        const slotIndex = encodedId % 100 - 1;
        if (store.campaignBookings.some((booking) => booking.id === bookingId)) return;
        const existing = recovered.get(bookingId);
        const period = {
          id: periodId,
          type: "Rickshaw" as const,
          vehicleIds: [],
          startDate: line.startDate,
          endDate: line.endDate,
          quantity: Math.max(existing?.vehiclePeriods.find((item) => item.id === periodId)?.quantity ?? 0, slotIndex + 1),
          dailyRate: line.dailyRate,
        };
        recovered.set(bookingId, {
          id: bookingId,
          month: line.startDate.slice(0, 7),
          clientId: bill.clientId,
          client: bill.client,
          startDate: line.startDate,
          endDate: line.endDate,
          vehiclePeriods: existing
            ? existing.vehiclePeriods.map((item) => item.id === periodId ? period : item)
            : [period],
          facilities: [],
        });
      });
    });
    return [...recovered.values()];
  };

  const bookingsForDate = (targetDate: string) => {
    const matching = store.campaignBookings
      .filter((booking) => {
        if (booking.stoppedAt && targetDate >= booking.stoppedAt) return false;
        return booking.startDate <= targetDate && bookingEnd(booking) >= targetDate;
      })
      .sort((left, right) =>
        left.startDate.localeCompare(right.startDate) || left.id - right.id,
      );
    matching.push(...historicalBookings(targetDate));
    return Array.from(
      matching
        .reduce((groups, booking) => {
          const key = booking.clientId
            ? `id:${booking.clientId}`
            : `name:${booking.client.firmName.trim().toLowerCase()}`;
          if (!groups.has(key)) groups.set(key, booking);
          return groups;
        }, new Map<string, CampaignBooking>())
        .values(),
    )
      .map((booking) => ({
        booking,
        periods: booking.vehiclePeriods.filter((period) => {
          if (booking.stoppedAt && targetDate >= booking.stoppedAt) return false;
          const periodEnd =
            booking.stoppedAt && booking.stoppedAt < period.endDate
              ? booking.stoppedAt
              : period.endDate;
          return period.startDate <= targetDate && periodEnd >= targetDate;
        }),
      }))
      .filter(({ periods }) => periods.length > 0);
  };
  const slotsForDate = (targetDate: string) =>
    bookingsForDate(targetDate).flatMap(({ booking, periods }) =>
      periods.flatMap((period) =>
        Array.from({ length: period.quantity }, (_, slotIndex) =>
          campaignSlotKey(booking.id, period.id, slotIndex),
        ),
      ),
    );
  const rawBookings = bookingsForDate(date);

  const bookings = [...rawBookings].sort((a, b) => {
    const statusA = bookingStatus(a.booking, store);
    const statusB = bookingStatus(b.booking, store);
    if (statusA === "Active" && statusB !== "Active") return -1;
    if (statusA !== "Active" && statusB === "Active") return 1;
    return a.booking.client.firmName.localeCompare(b.booking.client.firmName);
  });

  const slots = slotsForDate(date);
  const selectDate = (nextDate: string) => {
    if (
      dirty &&
      !window.confirm("Discard unsaved campaign attendance changes?")
    )
      return;
    setDate(nextDate);
    setDraft({ ...(store.campaignAttendance[nextDate] ?? {}) });
    setDirty(false);
  };
  const mark = (key: string, present: boolean) => {
    setDraft((current) => ({ ...current, [key]: present }));
    setDirty(true);
  };
  const save = () => {
    setStore((current) => ({
      ...current,
      campaignAttendance: { ...current.campaignAttendance, [date]: draft },
    }));
    setDirty(false);
    notify(`Campaign attendance saved for ${fmt(date)}`);
  };
  const calendarAttendance = { ...store.campaignAttendance, [date]: draft };

  return (
    <>
      <PageHead
        title="Campaign attendance"
        detail="Select a date to view and mark campaign vehicle slots; historical attendance remains saved by date"
      />
      <div className="op-attendance-layout">
        <AttendanceCalendar
          key={`campaign-${date.slice(0, 7)}`}
          selected={date}
          attendance={calendarAttendance}
          employeeIds={slots}
          employeeIdsForDate={slotsForDate}
          onSelect={selectDate}
        />
        <section className="op-attendance-sheet">
          <div className="op-toolbar">
            <label className="op-field">
              <span>Attendance date</span>
              <input
                type="date"
                value={date}
                onChange={(event) => selectDate(event.target.value)}
              />
            </label>
            <Button
              secondary
              onClick={() => {
                setDraft((current) => ({
                  ...current,
                  ...Object.fromEntries(slots.map((key) => [key, true])),
                }));
                setDirty(true);
              }}
            >
              Mark all present
            </Button>
            <Button
              secondary
              onClick={() => {
                setDraft((current) => ({
                  ...current,
                  ...Object.fromEntries(slots.map((key) => [key, false])),
                }));
                setDirty(true);
              }}
            >
              Mark all absent
            </Button>
            <Button
              secondary
              onClick={() => setShowReportModal(true)}
            >
              <FileText size={17} />
              Attendance report
            </Button>
            <Button onClick={save}>
              <Check size={17} />
              Save attendance
            </Button>
          </div>
          {dirty && <p className="op-unsaved">Unsaved changes</p>}
          {bookings.length ? (
            <section className="op-campaign-attendance-list">
              {bookings.map(({ booking, periods }) => (
                <article key={booking.id}>
                  <header>
                    <div>
                      <h2>{booking.client.firmName}</h2>
                      <p>
                        {fmt(booking.startDate)} to {fmt(bookingEnd(booking))}
                      </p>
                    </div>
                    <Status>{bookingStatus(booking, store)}</Status>
                  </header>
                  {periods.map((period) => (
                    <section key={period.id}>
                      <h3>
                        {period.type} <span>{period.quantity} slots</span>
                      </h3>
                      <div className="op-campaign-slot-grid">
                        {Array.from(
                          { length: period.quantity },
                          (_, slotIndex) => {
                            const key = campaignSlotKey(
                                booking.id,
                                period.id,
                                slotIndex,
                              ),
                              present =
                                draft[key] ??
                                (period.vehicleIds[slotIndex]
                                  ? store.vehicleAttendance[date]?.[
                                      period.vehicleIds[slotIndex]
                                    ]
                                  : undefined);
                            return (
                              <article key={key}>
                                <b>
                                  {period.type} {slotIndex + 1}
                                </b>
                                <small>
                                  {money(period.dailyRate)} / present day
                                </small>
                                <div>
                                  <button
                                    className={`op-attendance ${present === true ? "active" : ""}`}
                                    onClick={() => mark(key, true)}
                                  >
                                    <Check />
                                    Present
                                  </button>
                                  <button
                                    className={`op-attendance ${present === false ? "absent" : ""}`}
                                    onClick={() => mark(key, false)}
                                  >
                                    <X />
                                    Absent
                                  </button>
                                </div>
                              </article>
                            );
                          },
                        )}
                      </div>
                    </section>
                  ))}
                </article>
              ))}
            </section>
          ) : (
            <div className="op-empty-state">
              <CalendarDays />
              <h2>No campaign slots on this date</h2>
              <p>
                Create a campaign with vehicle quantities or choose a date
                within a campaign period.
              </p>
            </div>
          )}
        </section>
      </div>

      {showReportModal && (
        <CampaignAttendanceReportModal
          store={store}
          initialDate={date}
          close={() => setShowReportModal(false)}
        />
      )}
    </>
  );
}
