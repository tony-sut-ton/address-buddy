import { AddressEntry, AddressType, AssociatedWith } from './address-entry';

export interface AddressFilters {
  searchText: string;
  associatedWith: readonly AssociatedWith[];
  types: readonly AddressType[];
  tags: readonly string[];
  needsVerificationOnly: boolean;
}

export const NO_ADDRESS_FILTERS: AddressFilters = {
  searchText: '',
  associatedWith: [],
  types: [],
  tags: [],
  needsVerificationOnly: false,
};

export type AddressSortKey = 'lastName' | 'address' | 'associatedWith' | 'type';
export type SortDirection = 'ascending' | 'descending';

export interface AddressSortOrder {
  key: AddressSortKey;
  direction: SortDirection;
}

export const DEFAULT_ADDRESS_SORT_ORDER: AddressSortOrder = {
  key: 'lastName',
  direction: 'ascending',
};

export const ADDRESS_SORT_KEY_LABELS: Record<AddressSortKey, string> = {
  lastName: 'Last name',
  address: 'Address',
  associatedWith: 'Who',
  type: 'Type',
};

export const ADDRESS_SORT_KEYS = Object.keys(ADDRESS_SORT_KEY_LABELS) as AddressSortKey[];

type AddressEntryComparator = (first: AddressEntry, second: AddressEntry) => number;

const addressCollator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

const compareByName: AddressEntryComparator = (first, second) =>
  addressCollator.compare(first.lastName, second.lastName) ||
  addressCollator.compare(first.firstNames, second.firstNames);

const primaryComparatorBySortKey: Record<AddressSortKey, AddressEntryComparator> = {
  lastName: compareByName,
  address: (first, second) =>
    addressCollator.compare(first.city, second.city) ||
    addressCollator.compare(first.street, second.street),
  associatedWith: (first, second) =>
    addressCollator.compare(first.associatedWith, second.associatedWith),
  type: (first, second) => addressCollator.compare(first.type, second.type),
};

/**
 * Groups combine with AND, and the choices inside one group combine with OR,
 * so "Emma or Both, and Family" keeps Family entries that belong to Emma or to Both.
 */
export function filterAddressEntries(
  entries: readonly AddressEntry[],
  filters: AddressFilters,
): AddressEntry[] {
  const chosenTagsInLowerCase = filters.tags.map((tag) => tag.toLowerCase());
  const searchWords = splitIntoSearchWords(filters.searchText);

  return entries.filter((entry) => {
    const matchesAssociatedWith =
      filters.associatedWith.length === 0 || filters.associatedWith.includes(entry.associatedWith);
    const matchesType = filters.types.length === 0 || filters.types.includes(entry.type);
    const matchesTags =
      chosenTagsInLowerCase.length === 0 ||
      entry.tags.some((tag) => chosenTagsInLowerCase.includes(tag.toLowerCase()));
    const matchesVerification = !filters.needsVerificationOnly || entry.needsVerification;
    const matchesSearch = entryContainsEverySearchWord(entry, searchWords);
    return (
      matchesAssociatedWith && matchesType && matchesTags && matchesVerification && matchesSearch
    );
  });
}

function splitIntoSearchWords(searchText: string): string[] {
  const lowerCaseSearchText = searchText.toLowerCase();
  const searchWords = lowerCaseSearchText.split(/\s+/);
  return searchWords.filter((word) => word.length > 0);
}

function entryContainsEverySearchWord(entry: AddressEntry, searchWords: string[]): boolean {
  const searchableFields = [
    entry.lastName,
    entry.firstNames,
    entry.street,
    entry.unit,
    entry.city,
    entry.state,
    entry.postalCode,
    ...entry.tags,
  ];
  const searchableText = searchableFields.join(' ').toLowerCase();
  return searchWords.every((word) => searchableText.includes(word));
}

/**
 * Entries that tie on the chosen key fall back to last name and then first names,
 * always A to Z, so the order inside a group of equals never looks random.
 */
export function sortAddressEntries(
  entries: readonly AddressEntry[],
  sortOrder: AddressSortOrder,
): AddressEntry[] {
  const primaryComparator = primaryComparatorBySortKey[sortOrder.key];
  const directionMultiplier = sortOrder.direction === 'ascending' ? 1 : -1;
  const sortedEntries = [...entries];
  sortedEntries.sort((first, second) => {
    const primaryComparison = primaryComparator(first, second) * directionMultiplier;
    return primaryComparison !== 0 ? primaryComparison : compareByName(first, second);
  });
  return sortedEntries;
}

export function sortOrderAfterPressing(
  currentSortOrder: AddressSortOrder,
  pressedSortKey: AddressSortKey,
): AddressSortOrder {
  const isPressingTheActiveKeyInAscendingOrder =
    currentSortOrder.key === pressedSortKey && currentSortOrder.direction === 'ascending';
  return {
    key: pressedSortKey,
    direction: isPressingTheActiveKeyInAscendingOrder ? 'descending' : 'ascending',
  };
}

/** Tags that differ only in letter case count as one tag, spelled as it was first seen. */
export function listDistinctTags(entries: readonly AddressEntry[]): string[] {
  const firstSpellingByLowerCaseTag = new Map<string, string>();
  for (const entry of entries) {
    for (const tag of entry.tags) {
      const lowerCaseTag = tag.toLowerCase();
      if (!firstSpellingByLowerCaseTag.has(lowerCaseTag)) {
        firstSpellingByLowerCaseTag.set(lowerCaseTag, tag);
      }
    }
  }
  const distinctTags = [...firstSpellingByLowerCaseTag.values()];
  distinctTags.sort((first, second) => addressCollator.compare(first, second));
  return distinctTags;
}

export function withValueToggled<Value>(values: readonly Value[], toggledValue: Value): Value[] {
  return values.includes(toggledValue)
    ? values.filter((value) => value !== toggledValue)
    : [...values, toggledValue];
}

export function filtersWithoutUnknownTags(
  filters: AddressFilters,
  knownTags: readonly string[],
): AddressFilters {
  const knownTagsInLowerCase = knownTags.map((tag) => tag.toLowerCase());
  const tagsStillInUse = filters.tags.filter((tag) =>
    knownTagsInLowerCase.includes(tag.toLowerCase()),
  );
  return { ...filters, tags: tagsStillInUse };
}

export function countChosenFilterValues(filters: AddressFilters): number {
  const verificationFilterCount = filters.needsVerificationOnly ? 1 : 0;
  return (
    filters.associatedWith.length +
    filters.types.length +
    filters.tags.length +
    verificationFilterCount
  );
}

export function hasAnyActiveFilter(filters: AddressFilters): boolean {
  return countChosenFilterValues(filters) > 0 || filters.searchText.trim() !== '';
}

export function describeActiveFilters(filters: AddressFilters): string {
  const descriptionParts: string[] = [...filters.associatedWith, ...filters.types, ...filters.tags];
  if (filters.needsVerificationOnly) {
    descriptionParts.push('Needs verification');
  }
  const trimmedSearchText = filters.searchText.trim();
  if (trimmedSearchText) {
    descriptionParts.push(`"${trimmedSearchText}"`);
  }
  return descriptionParts.length > 0 ? descriptionParts.join(', ') : 'Everyone';
}

export function describeSortOrder(sortOrder: AddressSortOrder): string {
  const sortKeyLabel = ADDRESS_SORT_KEY_LABELS[sortOrder.key].toLowerCase();
  const directionSuffix = sortOrder.direction === 'descending' ? ', Z to A' : '';
  return `sorted by ${sortKeyLabel}${directionSuffix}`;
}
