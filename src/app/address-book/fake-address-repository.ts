import { AddressEntry, AddressInput } from './address-entry';
import { AddressRepository } from './address-repository';

/** An in-memory repository for component tests. Set nextWriteError to make the next write fail. */
export class FakeAddressRepository extends AddressRepository {
  storedEntries: AddressEntry[] = [];
  nextLoadError: Error | null = null;
  nextWriteError: Error | null = null;
  readonly deletedIds: string[] = [];
  readonly savedInputs: AddressInput[] = [];
  private nextCreatedEntryNumber = 1;

  async loadAllAddresses(): Promise<AddressEntry[]> {
    this.throwPendingError('nextLoadError');
    return [...this.storedEntries];
  }

  async createAddress(input: AddressInput): Promise<AddressEntry> {
    this.throwPendingError('nextWriteError');
    this.savedInputs.push(input);
    const createdEntry: AddressEntry = {
      ...input,
      id: `created-${this.nextCreatedEntryNumber++}`,
      createdAt: '2026-12-17T00:00:00.000Z',
      updatedAt: '2026-12-17T00:00:00.000Z',
    };
    this.storedEntries = [...this.storedEntries, createdEntry];
    return createdEntry;
  }

  async updateAddress(id: string, input: AddressInput): Promise<AddressEntry> {
    this.throwPendingError('nextWriteError');
    this.savedInputs.push(input);
    const existingEntry = this.storedEntries.find((entry) => entry.id === id)!;
    const updatedEntry: AddressEntry = { ...existingEntry, ...input };
    this.storedEntries = this.storedEntries.map((entry) =>
      entry.id === id ? updatedEntry : entry,
    );
    return updatedEntry;
  }

  async deleteAddress(id: string): Promise<void> {
    this.throwPendingError('nextWriteError');
    this.deletedIds.push(id);
    this.storedEntries = this.storedEntries.filter((entry) => entry.id !== id);
  }

  private throwPendingError(pendingErrorName: 'nextLoadError' | 'nextWriteError'): void {
    const pendingError = this[pendingErrorName];
    if (pendingError !== null) {
      this[pendingErrorName] = null;
      throw pendingError;
    }
  }
}
