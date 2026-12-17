import {
  AddressDraft,
  IncompleteAddressDraftError,
  addressInputFromValidDraft,
  createAddressDraft,
  sortServerValidationMessages,
  validateAddressDraft,
} from './address-draft';
import { createTestAddressEntry } from './test-address-entries';

describe('address draft', () => {
  const completeDraft: AddressDraft = {
    firstNames: ' Dana ',
    lastName: ' Baker ',
    street: '9 Elm Ave',
    unit: '#3',
    city: 'Austin',
    state: 'TX',
    postalCode: '78701',
    associatedWith: 'Emma',
    type: 'Friend',
    tags: ['Party'],
    needsVerification: true,
  };

  describe('validateAddressDraft', () => {
    it('accepts a complete draft', () => {
      expect(validateAddressDraft(completeDraft)).toEqual({});
    });

    it('accepts a draft without first names, unit, or tags', () => {
      const draftWithoutOptionalFields = { ...completeDraft, firstNames: '', unit: '', tags: [] };

      expect(validateAddressDraft(draftWithoutOptionalFields)).toEqual({});
    });

    it('explains every missing required field', () => {
      const emptyDraft = createAddressDraft(null);

      expect(validateAddressDraft(emptyDraft)).toEqual({
        lastName: 'Enter a last name.',
        street: 'Enter a street address.',
        city: 'Enter a city.',
        state: 'Choose a state.',
        postalCode: 'Enter a 5-digit ZIP code.',
        associatedWith: 'Choose who this is associated with.',
        type: 'Choose a type.',
      });
    });

    it('treats whitespace-only text as missing', () => {
      const whitespaceDraft = { ...completeDraft, lastName: '   ', city: ' ' };

      expect(Object.keys(validateAddressDraft(whitespaceDraft))).toEqual(['lastName', 'city']);
    });

    it('accepts five-digit and ZIP+4 codes and rejects anything else', () => {
      const zipErrorFor = (postalCode: string) =>
        validateAddressDraft({ ...completeDraft, postalCode }).postalCode;

      expect(zipErrorFor('02110')).toBeUndefined();
      expect(zipErrorFor('02110-1234')).toBeUndefined();
      expect(zipErrorFor('2110')).toBe('Enter a 5-digit ZIP code.');
      expect(zipErrorFor('ABCDE')).toBe('Enter a 5-digit ZIP code.');
    });
  });

  describe('createAddressDraft', () => {
    it('copies an entry being edited without sharing its tag list', () => {
      const entry = createTestAddressEntry({ tags: ['Christmas'] });

      const draft = createAddressDraft(entry);

      expect(draft.lastName).toBe(entry.lastName);
      expect(draft.tags).toEqual(['Christmas']);
      expect(draft.tags).not.toBe(entry.tags);
    });
  });

  describe('addressInputFromValidDraft', () => {
    it('trims the text fields', () => {
      const addressInput = addressInputFromValidDraft(completeDraft);

      expect(addressInput.firstNames).toBe('Dana');
      expect(addressInput.lastName).toBe('Baker');
      expect(addressInput.needsVerification).toBe(true);
    });

    it('refuses a draft whose dropdowns are unchosen', () => {
      expect(() => addressInputFromValidDraft({ ...completeDraft, type: '' })).toThrow(
        IncompleteAddressDraftError,
      );
    });
  });

  describe('sortServerValidationMessages', () => {
    it('places messages for known fields next to those fields and keeps the rest', () => {
      const serverValidationMessages = sortServerValidationMessages([
        { field: 'postalCode', message: 'ZIP must be 5 digits.' },
        { field: 'tags', message: 'Too many tags.' },
        { field: 'body', message: 'Something else went wrong.' },
      ]);

      expect(serverValidationMessages).toEqual({
        fieldErrors: { postalCode: 'ZIP must be 5 digits.', tags: 'Too many tags.' },
        messagesForUnknownFields: ['Something else went wrong.'],
      });
    });
  });
});
