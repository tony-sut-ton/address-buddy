import { AddressEntry, AddressInput, AddressType, AssociatedWith } from './address-entry';
import { InvalidAddressDetail } from './address-repository';

/** What the form holds while someone is typing: the dropdowns may still be unchosen. */
export interface AddressDraft {
  firstNames: string;
  lastName: string;
  street: string;
  unit: string;
  city: string;
  state: string;
  postalCode: string;
  associatedWith: AssociatedWith | '';
  type: AddressType | '';
  tags: string[];
  needsVerification: boolean;
}

export type AddressDraftField = keyof AddressDraft;
export type AddressFieldErrors = Partial<Record<AddressDraftField, string>>;

export interface ServerValidationMessages {
  fieldErrors: AddressFieldErrors;
  messagesForUnknownFields: string[];
}

export class IncompleteAddressDraftError extends Error {
  constructor(missingFieldName: string) {
    super(`The address draft cannot be saved without ${missingFieldName}`);
    this.name = 'IncompleteAddressDraftError';
  }
}

const ZIP_CODE_PATTERN = /^\d{5}(-\d{4})?$/;

const ADDRESS_DRAFT_FIELDS: readonly AddressDraftField[] = [
  'firstNames',
  'lastName',
  'street',
  'unit',
  'city',
  'state',
  'postalCode',
  'associatedWith',
  'type',
  'tags',
  'needsVerification',
];

export function createAddressDraft(entryBeingEdited: AddressEntry | null): AddressDraft {
  if (entryBeingEdited === null) {
    return {
      firstNames: '',
      lastName: '',
      street: '',
      unit: '',
      city: '',
      state: '',
      postalCode: '',
      associatedWith: '',
      type: '',
      tags: [],
      needsVerification: false,
    };
  }
  return {
    firstNames: entryBeingEdited.firstNames,
    lastName: entryBeingEdited.lastName,
    street: entryBeingEdited.street,
    unit: entryBeingEdited.unit,
    city: entryBeingEdited.city,
    state: entryBeingEdited.state,
    postalCode: entryBeingEdited.postalCode,
    associatedWith: entryBeingEdited.associatedWith,
    type: entryBeingEdited.type,
    tags: [...entryBeingEdited.tags],
    needsVerification: entryBeingEdited.needsVerification,
  };
}

export function validateAddressDraft(draft: AddressDraft): AddressFieldErrors {
  const fieldErrors: AddressFieldErrors = {};
  if (!draft.lastName.trim()) {
    fieldErrors.lastName = 'Enter a last name.';
  }
  if (!draft.street.trim()) {
    fieldErrors.street = 'Enter a street address.';
  }
  if (!draft.city.trim()) {
    fieldErrors.city = 'Enter a city.';
  }
  if (!draft.state) {
    fieldErrors.state = 'Choose a state.';
  }
  if (!ZIP_CODE_PATTERN.test(draft.postalCode.trim())) {
    fieldErrors.postalCode = 'Enter a 5-digit ZIP code.';
  }
  if (draft.associatedWith === '') {
    fieldErrors.associatedWith = 'Choose who this is associated with.';
  }
  if (draft.type === '') {
    fieldErrors.type = 'Choose a type.';
  }
  return fieldErrors;
}

export function addressInputFromValidDraft(draft: AddressDraft): AddressInput {
  if (draft.associatedWith === '') {
    throw new IncompleteAddressDraftError('who it is associated with');
  }
  if (draft.type === '') {
    throw new IncompleteAddressDraftError('a type');
  }
  return {
    firstNames: draft.firstNames.trim(),
    lastName: draft.lastName.trim(),
    street: draft.street.trim(),
    unit: draft.unit.trim(),
    city: draft.city.trim(),
    state: draft.state,
    postalCode: draft.postalCode.trim(),
    associatedWith: draft.associatedWith,
    type: draft.type,
    tags: [...draft.tags],
    needsVerification: draft.needsVerification,
  };
}

export function sortServerValidationMessages(
  details: readonly InvalidAddressDetail[],
): ServerValidationMessages {
  const fieldErrors: AddressFieldErrors = {};
  const messagesForUnknownFields: string[] = [];
  for (const detail of details) {
    const isKnownField = (ADDRESS_DRAFT_FIELDS as readonly string[]).includes(detail.field);
    if (isKnownField) {
      fieldErrors[detail.field as AddressDraftField] = detail.message;
    } else {
      messagesForUnknownFields.push(detail.message);
    }
  }
  return { fieldErrors, messagesForUnknownFields };
}
