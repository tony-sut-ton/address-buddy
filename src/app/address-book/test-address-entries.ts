import { AddressEntry } from './address-entry';

let nextTestEntryNumber = 1;

export function createTestAddressEntry(overrides: Partial<AddressEntry> = {}): AddressEntry {
  const testEntryNumber = nextTestEntryNumber++;
  return {
    id: `test-entry-${testEntryNumber}`,
    lastName: 'Adler',
    firstNames: 'Ruth & Sam',
    street: '12 Oak St',
    unit: '',
    city: 'Madison',
    state: 'WI',
    postalCode: '53703',
    associatedWith: 'Both',
    type: 'Family',
    tags: [],
    needsVerification: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}
