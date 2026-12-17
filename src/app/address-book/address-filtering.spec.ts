import {
  AddressFilters,
  NO_ADDRESS_FILTERS,
  countChosenFilterValues,
  describeActiveFilters,
  describeSortOrder,
  filterAddressEntries,
  filtersWithoutUnknownTags,
  hasAnyActiveFilter,
  listDistinctTags,
  sortAddressEntries,
  sortOrderAfterPressing,
  withValueToggled,
} from './address-filtering';
import { createTestAddressEntry } from './test-address-entries';

describe('address filtering', () => {
  const adlerFamilyBoth = createTestAddressEntry({
    lastName: 'Adler',
    associatedWith: 'Both',
    type: 'Family',
    tags: ['Christmas'],
  });
  const bakerFriendEmmaFlagged = createTestAddressEntry({
    lastName: 'Baker',
    firstNames: 'Dana',
    street: '9 Elm Ave',
    city: 'Austin',
    associatedWith: 'Emma',
    type: 'Friend',
    tags: ['Party'],
    needsVerification: true,
  });
  const cohenFamilyEmma = createTestAddressEntry({
    lastName: 'Cohen',
    street: '88 Pine Rd',
    city: 'Chicago',
    associatedWith: 'Emma',
    type: 'Family',
    tags: ['bar mitzvah', 'Party'],
  });
  const hughesOtherTony = createTestAddressEntry({
    lastName: 'Hughes',
    associatedWith: 'Tony',
    type: 'Other',
    tags: [],
  });
  const allEntries = [adlerFamilyBoth, bakerFriendEmmaFlagged, cohenFamilyEmma, hughesOtherTony];

  function filtersWith(overrides: Partial<AddressFilters>): AddressFilters {
    return { ...NO_ADDRESS_FILTERS, ...overrides };
  }

  function lastNamesOf(entries: { lastName: string }[]): string[] {
    return entries.map((entry) => entry.lastName);
  }

  describe('filterAddressEntries', () => {
    it('keeps every entry when no filter is chosen', () => {
      expect(filterAddressEntries(allEntries, NO_ADDRESS_FILTERS)).toEqual(allEntries);
    });

    it('combines choices inside one group with OR', () => {
      const filteredEntries = filterAddressEntries(
        allEntries,
        filtersWith({ associatedWith: ['Both', 'Tony'] }),
      );

      expect(lastNamesOf(filteredEntries)).toEqual(['Adler', 'Hughes']);
    });

    it('combines groups with AND', () => {
      const filteredEntries = filterAddressEntries(
        allEntries,
        filtersWith({ associatedWith: ['Emma', 'Both'], types: ['Family'] }),
      );

      expect(lastNamesOf(filteredEntries)).toEqual(['Adler', 'Cohen']);
    });

    it('keeps entries with any of the chosen tags, ignoring letter case', () => {
      const filteredEntries = filterAddressEntries(
        allEntries,
        filtersWith({ tags: ['Christmas', 'Bar Mitzvah'] }),
      );

      expect(lastNamesOf(filteredEntries)).toEqual(['Adler', 'Cohen']);
    });

    it('keeps only flagged entries when needs verification is chosen', () => {
      const filteredEntries = filterAddressEntries(
        allEntries,
        filtersWith({ needsVerificationOnly: true }),
      );

      expect(lastNamesOf(filteredEntries)).toEqual(['Baker']);
    });

    it('requires every search word to appear in the name, street, city, or tags', () => {
      expect(
        lastNamesOf(filterAddressEntries(allEntries, filtersWith({ searchText: 'dana austin' }))),
      ).toEqual(['Baker']);
      expect(
        lastNamesOf(filterAddressEntries(allEntries, filtersWith({ searchText: 'PARTY' }))),
      ).toEqual(['Baker', 'Cohen']);
      expect(
        lastNamesOf(filterAddressEntries(allEntries, filtersWith({ searchText: 'pine' }))),
      ).toEqual(['Cohen']);
      expect(filterAddressEntries(allEntries, filtersWith({ searchText: 'dana chicago' }))).toEqual(
        [],
      );
    });

    it('applies search together with the chip filters', () => {
      const filteredEntries = filterAddressEntries(
        allEntries,
        filtersWith({ searchText: 'party', types: ['Family'] }),
      );

      expect(lastNamesOf(filteredEntries)).toEqual(['Cohen']);
    });
  });

  describe('sortAddressEntries', () => {
    const zimmerInBoston = createTestAddressEntry({
      lastName: 'Zimmer',
      firstNames: 'Al',
      city: 'Boston',
      street: '9 Main St',
      associatedWith: 'Margo',
      type: 'Friend',
    });
    const youngInBoston = createTestAddressEntry({
      lastName: 'Young',
      firstNames: 'Bo',
      city: 'Boston',
      street: '12 Main St',
      associatedWith: 'Emma',
      type: 'Other',
    });
    const xuInAustin = createTestAddressEntry({
      lastName: 'Xu',
      firstNames: 'Cy',
      city: 'Austin',
      street: '1 Elm St',
      associatedWith: 'Emma',
      type: 'Family',
    });
    const unsortedEntries = [zimmerInBoston, youngInBoston, xuInAustin];

    it('sorts by last name A to Z and Z to A', () => {
      expect(
        lastNamesOf(
          sortAddressEntries(unsortedEntries, { key: 'lastName', direction: 'ascending' }),
        ),
      ).toEqual(['Xu', 'Young', 'Zimmer']);
      expect(
        lastNamesOf(
          sortAddressEntries(unsortedEntries, { key: 'lastName', direction: 'descending' }),
        ),
      ).toEqual(['Zimmer', 'Young', 'Xu']);
    });

    it('sorts by address using city first and then street, comparing house numbers as numbers', () => {
      expect(
        lastNamesOf(
          sortAddressEntries(unsortedEntries, { key: 'address', direction: 'ascending' }),
        ),
      ).toEqual(['Xu', 'Zimmer', 'Young']);
      expect(
        lastNamesOf(
          sortAddressEntries(unsortedEntries, { key: 'address', direction: 'descending' }),
        ),
      ).toEqual(['Young', 'Zimmer', 'Xu']);
    });

    it('sorts by who, breaking ties by last name A to Z in both directions', () => {
      expect(
        lastNamesOf(
          sortAddressEntries(unsortedEntries, { key: 'associatedWith', direction: 'ascending' }),
        ),
      ).toEqual(['Xu', 'Young', 'Zimmer']);
      expect(
        lastNamesOf(
          sortAddressEntries(unsortedEntries, { key: 'associatedWith', direction: 'descending' }),
        ),
      ).toEqual(['Zimmer', 'Xu', 'Young']);
    });

    it('sorts by type', () => {
      expect(
        lastNamesOf(sortAddressEntries(unsortedEntries, { key: 'type', direction: 'ascending' })),
      ).toEqual(['Xu', 'Zimmer', 'Young']);
      expect(
        lastNamesOf(sortAddressEntries(unsortedEntries, { key: 'type', direction: 'descending' })),
      ).toEqual(['Young', 'Zimmer', 'Xu']);
    });

    it('breaks a last-name tie with first names', () => {
      const samBerg = createTestAddressEntry({ lastName: 'Berg', firstNames: 'Sam' });
      const annBerg = createTestAddressEntry({ lastName: 'berg', firstNames: 'Ann' });

      const sortedEntries = sortAddressEntries([samBerg, annBerg], {
        key: 'lastName',
        direction: 'ascending',
      });

      expect(sortedEntries).toEqual([annBerg, samBerg]);
    });

    it('does not reorder the list it was given', () => {
      const entriesBeforeSorting = [...unsortedEntries];

      sortAddressEntries(unsortedEntries, { key: 'lastName', direction: 'ascending' });

      expect(unsortedEntries).toEqual(entriesBeforeSorting);
    });
  });

  describe('sortOrderAfterPressing', () => {
    it('reverses the direction when the active heading is pressed again', () => {
      expect(
        sortOrderAfterPressing({ key: 'lastName', direction: 'ascending' }, 'lastName'),
      ).toEqual({ key: 'lastName', direction: 'descending' });
      expect(
        sortOrderAfterPressing({ key: 'lastName', direction: 'descending' }, 'lastName'),
      ).toEqual({ key: 'lastName', direction: 'ascending' });
    });

    it('starts a newly pressed heading A to Z', () => {
      expect(sortOrderAfterPressing({ key: 'lastName', direction: 'descending' }, 'type')).toEqual({
        key: 'type',
        direction: 'ascending',
      });
    });
  });

  describe('listDistinctTags', () => {
    it('lists each tag once, ignoring letter case, using the first spelling seen, A to Z', () => {
      const entriesWithOverlappingTags = [
        createTestAddressEntry({ tags: ['Party', 'christmas'] }),
        createTestAddressEntry({ tags: ['Christmas', 'party', 'Bar Mitzvah'] }),
      ];

      expect(listDistinctTags(entriesWithOverlappingTags)).toEqual([
        'Bar Mitzvah',
        'christmas',
        'Party',
      ]);
    });

    it('returns no tags for an empty book', () => {
      expect(listDistinctTags([])).toEqual([]);
    });
  });

  describe('filter helpers', () => {
    it('toggles a value in and out of a list without changing the original', () => {
      const originalValues = ['Emma'];

      expect(withValueToggled(originalValues, 'Tony')).toEqual(['Emma', 'Tony']);
      expect(withValueToggled(originalValues, 'Emma')).toEqual([]);
      expect(originalValues).toEqual(['Emma']);
    });

    it('drops tag filters for tags that no longer exist', () => {
      const filters = filtersWith({ tags: ['Christmas', 'Gone'] });

      expect(filtersWithoutUnknownTags(filters, ['christmas']).tags).toEqual(['Christmas']);
    });

    it('counts chosen chip values and notices search text', () => {
      const filters = filtersWith({
        associatedWith: ['Emma'],
        types: ['Family', 'Friend'],
        tags: ['Party'],
        needsVerificationOnly: true,
      });

      expect(countChosenFilterValues(filters)).toBe(5);
      expect(hasAnyActiveFilter(NO_ADDRESS_FILTERS)).toBe(false);
      expect(hasAnyActiveFilter(filtersWith({ searchText: '  ' }))).toBe(false);
      expect(hasAnyActiveFilter(filtersWith({ searchText: 'oak' }))).toBe(true);
    });

    it('describes the active filters for the printout heading', () => {
      expect(describeActiveFilters(NO_ADDRESS_FILTERS)).toBe('Everyone');
      expect(
        describeActiveFilters(
          filtersWith({
            types: ['Family'],
            tags: ['Christmas'],
            needsVerificationOnly: true,
            searchText: ' oak ',
          }),
        ),
      ).toBe('Family, Christmas, Needs verification, "oak"');
    });

    it('describes the sort order for the printout heading', () => {
      expect(describeSortOrder({ key: 'lastName', direction: 'ascending' })).toBe(
        'sorted by last name',
      );
      expect(describeSortOrder({ key: 'address', direction: 'descending' })).toBe(
        'sorted by address, Z to A',
      );
    });
  });
});
