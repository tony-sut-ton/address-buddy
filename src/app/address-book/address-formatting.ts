import { AddressEntry } from './address-entry';

export interface AddressBlock {
  nameLine: string;
  streetLine: string;
  cityLine: string;
}

type AddressBlockSource = Pick<
  AddressEntry,
  'firstNames' | 'lastName' | 'street' | 'unit' | 'city' | 'state' | 'postalCode'
>;

export function formatDisplayName(entry: Pick<AddressEntry, 'firstNames' | 'lastName'>): string {
  const trimmedFirstNames = entry.firstNames.trim();
  const trimmedLastName = entry.lastName.trim();
  return trimmedFirstNames ? `${trimmedFirstNames} ${trimmedLastName}` : trimmedLastName;
}

export function formatStreetLine(entry: Pick<AddressEntry, 'street' | 'unit'>): string {
  const trimmedStreet = entry.street.trim();
  const trimmedUnit = entry.unit.trim();
  return trimmedUnit ? `${trimmedStreet} ${trimmedUnit}` : trimmedStreet;
}

export function formatCityLine(entry: Pick<AddressEntry, 'city' | 'state' | 'postalCode'>): string {
  return `${entry.city.trim()}, ${entry.state.trim()} ${entry.postalCode.trim()}`;
}

export function formatAddressBlock(entry: AddressBlockSource): AddressBlock {
  return {
    nameLine: formatDisplayName(entry),
    streetLine: formatStreetLine(entry),
    cityLine: formatCityLine(entry),
  };
}
