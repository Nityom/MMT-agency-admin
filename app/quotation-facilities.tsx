import type { QuotationFacility } from "./fleet-domain";

const inclusionFacilities = [
  { name: "Electricity charging", legacyName: "E-rickshaw including electric charging" },
  { name: "Complete distribution", legacyName: "Pamphlet distribution" },
];

const inclusionText = (selected: boolean) => selected ? "Including" : "Not Including";

export function quotationInclusionFacilities(saved: QuotationFacility[] = []): QuotationFacility[] {
  return inclusionFacilities.map(({ name, legacyName }) => ({
    name,
    selected: (saved.find((facility) => facility.name === name) ??
      saved.find((facility) => facility.name === legacyName))?.selected ?? false,
    fromTime: "",
    toTime: "",
  }));
}

export function QuotationInclusionFields({
  facilities,
  onChange,
}: {
  facilities: QuotationFacility[];
  onChange: (facilities: QuotationFacility[]) => void;
}) {
  return facilities.map((facility) => (
    <label className="op-field" key={facility.name}>
      <span>{facility.name}</span>
      <select
        aria-label={facility.name}
        value={facility.selected ? "including" : "not-including"}
        onChange={(event) => {
          const selected = event.target.value === "including";
          onChange(facilities.map((item) =>
            item.name === facility.name ? { ...item, selected } : item,
          ));
        }}
      >
        <option value="including">{inclusionText(true)}</option>
        <option value="not-including">{inclusionText(false)}</option>
      </select>
    </label>
  ));
}

export function QuotationFacilityDetails({ facilities = [] }: { facilities?: QuotationFacility[] }) {
  const details = facilities.flatMap((facility) => {
    const inclusion = inclusionFacilities.find(({ name, legacyName }) =>
      facility.name === name || facility.name === legacyName,
    );
    if (inclusion) {
      return [{ name: inclusion.name, detail: inclusionText(facility.selected) }];
    }
    if (!facility.selected) return [];
    return [{ name: facility.name, detail: `${facility.fromTime} to ${facility.toTime}` }];
  });

  if (!details.length) return <p>No additional facilities selected.</p>;

  return details.map(({ name, detail }) => (
    <p key={name}><b>{name}:</b> {detail}</p>
  ));
}
