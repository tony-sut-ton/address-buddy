import { vi } from 'vitest';
import { AddressInput } from './address-entry';
import {
  ADDRESS_STORAGE_KEY,
  LocalStorageAddressRepository,
  StoredAddressNotFoundError,
} from './local-storage-address-repository';

describe('LocalStorageAddressRepository', () => {
  const newFriendInput: AddressInput = {
    lastName: 'Okafor',
    firstNames: 'Ada',
    street: '4 Hill St',
    unit: '',
    city: 'Atlanta',
    state: 'GA',
    postalCode: '30303',
    associatedWith: 'Tony',
    type: 'Friend',
    tags: ['Party'],
    needsVerification: false,
  };

  function readStoredLastNames(): string[] {
    const storedEntries = JSON.parse(localStorage.getItem(ADDRESS_STORAGE_KEY)!) as {
      lastName: string;
    }[];
    return storedEntries.map((entry) => entry.lastName);
  }

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('seeds the fourteen sample people the first time and stores them', async () => {
    const repository = new LocalStorageAddressRepository();

    const loadedEntries = await repository.loadAllAddresses();

    expect(loadedEntries).toHaveLength(14);
    expect(loadedEntries[0].lastName).toBe('Adler');
    expect(readStoredLastNames()).toHaveLength(14);
  });

  it('loads what is already stored instead of seeding again', async () => {
    const firstVisitRepository = new LocalStorageAddressRepository();
    const sampleEntries = await firstVisitRepository.loadAllAddresses();
    await firstVisitRepository.deleteAddress(sampleEntries[0].id);

    const secondVisitRepository = new LocalStorageAddressRepository();
    const reloadedEntries = await secondVisitRepository.loadAllAddresses();

    expect(reloadedEntries).toHaveLength(13);
    expect(reloadedEntries.map((entry) => entry.lastName)).not.toContain('Adler');
  });

  it('keeps an empty book empty after a reload', async () => {
    localStorage.setItem(ADDRESS_STORAGE_KEY, '[]');

    const loadedEntries = await new LocalStorageAddressRepository().loadAllAddresses();

    expect(loadedEntries).toEqual([]);
  });

  it('creates an address with an id and timestamps, and persists it', async () => {
    const repository = new LocalStorageAddressRepository();

    const createdEntry = await repository.createAddress(newFriendInput);

    expect(createdEntry).toMatchObject(newFriendInput);
    expect(createdEntry.id).toBeTruthy();
    expect(createdEntry.createdAt).toBe(createdEntry.updatedAt);
    const reloadedEntries = await new LocalStorageAddressRepository().loadAllAddresses();
    expect(reloadedEntries.find((entry) => entry.id === createdEntry.id)).toEqual(createdEntry);
  });

  it('updates an address in place, keeping its id and creation time', async () => {
    const repository = new LocalStorageAddressRepository();
    const createdEntry = await repository.createAddress(newFriendInput);

    const updatedEntry = await repository.updateAddress(createdEntry.id, {
      ...newFriendInput,
      city: 'Savannah',
    });

    expect(updatedEntry.id).toBe(createdEntry.id);
    expect(updatedEntry.createdAt).toBe(createdEntry.createdAt);
    const reloadedEntries = await new LocalStorageAddressRepository().loadAllAddresses();
    expect(reloadedEntries.find((entry) => entry.id === createdEntry.id)?.city).toBe('Savannah');
  });

  it('refuses to update an address that is not stored', async () => {
    const repository = new LocalStorageAddressRepository();

    await expect(repository.updateAddress('missing-id', newFriendInput)).rejects.toBeInstanceOf(
      StoredAddressNotFoundError,
    );
  });

  it('does not let callers change stored entries by mutating what they were given', async () => {
    const repository = new LocalStorageAddressRepository();
    const loadedEntries = await repository.loadAllAddresses();

    loadedEntries[0].tags.push('Mutated');

    const reloadedEntries = await repository.loadAllAddresses();
    expect(reloadedEntries[0].tags).not.toContain('Mutated');
  });

  it('keeps working in memory when the browser blocks storage', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    const repository = new LocalStorageAddressRepository();

    await repository.createAddress(newFriendInput);
    const loadedEntries = await repository.loadAllAddresses();

    expect(loadedEntries).toHaveLength(15);
    expect(loadedEntries.at(-1)?.lastName).toBe('Okafor');
  });
});
