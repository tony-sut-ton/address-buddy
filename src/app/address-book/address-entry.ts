export const ASSOCIATED_WITH_VALUES = ['Emma', 'Tony', 'Both', 'Margo'] as const;
export type AssociatedWith = (typeof ASSOCIATED_WITH_VALUES)[number];

export const ADDRESS_TYPE_VALUES = ['Family', 'Friend', 'Other'] as const;
export type AddressType = (typeof ADDRESS_TYPE_VALUES)[number];

export const US_STATE_CODES = [
  'AL',
  'AK',
  'AZ',
  'AR',
  'CA',
  'CO',
  'CT',
  'DE',
  'DC',
  'FL',
  'GA',
  'HI',
  'ID',
  'IL',
  'IN',
  'IA',
  'KS',
  'KY',
  'LA',
  'ME',
  'MD',
  'MA',
  'MI',
  'MN',
  'MS',
  'MO',
  'MT',
  'NE',
  'NV',
  'NH',
  'NJ',
  'NM',
  'NY',
  'NC',
  'ND',
  'OH',
  'OK',
  'OR',
  'PA',
  'RI',
  'SC',
  'SD',
  'TN',
  'TX',
  'UT',
  'VT',
  'VA',
  'WA',
  'WV',
  'WI',
  'WY',
] as const;

export interface AddressEntry {
  id: string;
  lastName: string;
  firstNames: string;
  street: string;
  unit: string;
  city: string;
  state: string;
  postalCode: string;
  associatedWith: AssociatedWith;
  type: AddressType;
  tags: string[];
  needsVerification: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AddressInput = Omit<AddressEntry, 'id' | 'createdAt' | 'updatedAt'>;
