import { Injectable } from '@angular/core';
import { AddressEntry, AddressInput } from './address-entry';
import { AddressRepository } from './address-repository';
import { createSampleAddressEntries } from './sample-address-entries';

export const ADDRESS_STORAGE_KEY = 'addressbuddy.addresses';

export class StoredAddressNotFoundError extends Error {
  constructor(id: string) {
    super(`No stored address has the id ${id}`);
    this.name = 'StoredAddressNotFoundError';
  }
}

/**
 * Keeps the address book in this browser's localStorage for local development. The first
 * load seeds it with sample people. When storage is blocked, the book still works in memory
 * for the rest of the visit.
 */
@Injectable()
export class LocalStorageAddressRepository extends AddressRepository {
  private entriesInMemory: AddressEntry[] | null = null;

  async loadAllAddresses(): Promise<AddressEntry[]> {
    const storedEntries = this.readEntries();
    return storedEntries.map(copyAddressEntry);
  }

  async createAddress(input: AddressInput): Promise<AddressEntry> {
    const creationTimestamp = new Date().toISOString();
    const createdEntry: AddressEntry = {
      ...input,
      tags: [...input.tags],
      id: crypto.randomUUID(),
      createdAt: creationTimestamp,
      updatedAt: creationTimestamp,
    };
    const entriesWithCreatedEntry = [...this.readEntries(), createdEntry];
    this.writeEntriesToStorage(entriesWithCreatedEntry);
    return copyAddressEntry(createdEntry);
  }

  async updateAddress(id: string, input: AddressInput): Promise<AddressEntry> {
    const existingEntries = this.readEntries();
    const existingEntry = existingEntries.find((entry) => entry.id === id);
    if (!existingEntry) {
      throw new StoredAddressNotFoundError(id);
    }
    const updatedEntry: AddressEntry = {
      ...input,
      tags: [...input.tags],
      id,
      createdAt: existingEntry.createdAt,
      updatedAt: new Date().toISOString(),
    };
    const entriesWithUpdatedEntry = existingEntries.map((entry) =>
      entry.id === id ? updatedEntry : entry,
    );
    this.writeEntriesToStorage(entriesWithUpdatedEntry);
    return copyAddressEntry(updatedEntry);
  }

  async deleteAddress(id: string): Promise<void> {
    const existingEntries = this.readEntries();
    const remainingEntries = existingEntries.filter((entry) => entry.id !== id);
    this.writeEntriesToStorage(remainingEntries);
  }

  private readEntries(): AddressEntry[] {
    if (this.entriesInMemory !== null) {
      return this.entriesInMemory;
    }
    const storedEntries = this.readEntriesFromStorage();
    if (storedEntries !== null) {
      this.entriesInMemory = storedEntries;
      return storedEntries;
    }
    const sampleEntries = createSampleAddressEntries();
    this.writeEntriesToStorage(sampleEntries);
    return sampleEntries;
  }

  private readEntriesFromStorage(): AddressEntry[] | null {
    try {
      const storedText = localStorage.getItem(ADDRESS_STORAGE_KEY);
      return storedText === null ? null : (JSON.parse(storedText) as AddressEntry[]);
    } catch {
      return null;
    }
  }

  private writeEntriesToStorage(entries: AddressEntry[]): void {
    this.entriesInMemory = entries;
    try {
      localStorage.setItem(ADDRESS_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Storage is full or blocked; the in-memory copy keeps this visit working.
    }
  }
}

function copyAddressEntry(entry: AddressEntry): AddressEntry {
  return { ...entry, tags: [...entry.tags] };
}
