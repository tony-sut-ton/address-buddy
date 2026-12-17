import { AddressEntry, AddressInput } from './address-entry';

export interface InvalidAddressDetail {
  field: string;
  message: string;
}

export class AddressBookNotSignedInError extends Error {
  constructor() {
    super('The address book refused the request because nobody is signed in');
    this.name = 'AddressBookNotSignedInError';
  }
}

export class InvalidAddressError extends Error {
  constructor(readonly details: readonly InvalidAddressDetail[]) {
    super(
      `The address book rejected the address: ${details.map((detail) => detail.field).join(', ')}`,
    );
    this.name = 'InvalidAddressError';
  }
}

export class AddressServerUnreachableError extends Error {
  constructor(reason: string, options?: ErrorOptions) {
    super(`Could not reach the address book: ${reason}`, options);
    this.name = 'AddressServerUnreachableError';
  }
}

/**
 * Where the address book is stored. The real app talks to the API; `ng serve` keeps
 * addresses in the browser so the app is fully clickable without the cloud.
 */
export abstract class AddressRepository {
  abstract loadAllAddresses(): Promise<AddressEntry[]>;
  abstract createAddress(input: AddressInput): Promise<AddressEntry>;
  abstract updateAddress(id: string, input: AddressInput): Promise<AddressEntry>;
  abstract deleteAddress(id: string): Promise<void>;
}
