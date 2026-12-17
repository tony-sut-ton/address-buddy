import {
  formatAddressBlock,
  formatCityLine,
  formatDisplayName,
  formatStreetLine,
} from './address-formatting';
import { createTestAddressEntry } from './test-address-entries';

describe('address formatting', () => {
  it('builds the three-line block of full name, street, and city line', () => {
    const entry = createTestAddressEntry({
      firstNames: 'Dana',
      lastName: 'Baker',
      street: '9 Elm Ave',
      unit: '#3',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
    });

    expect(formatAddressBlock(entry)).toEqual({
      nameLine: 'Dana Baker',
      streetLine: '9 Elm Ave #3',
      cityLine: 'Austin, TX 78701',
    });
  });

  it('uses only the last name when there are no first names', () => {
    expect(formatDisplayName({ firstNames: '', lastName: 'Kaplan' })).toBe('Kaplan');
    expect(formatDisplayName({ firstNames: '   ', lastName: 'Kaplan' })).toBe('Kaplan');
  });

  it('keeps several first names together before the last name', () => {
    expect(formatDisplayName({ firstNames: 'Ruth & Sam', lastName: 'Adler' })).toBe(
      'Ruth & Sam Adler',
    );
  });

  it('leaves the unit off the street line when there is none', () => {
    expect(formatStreetLine({ street: '12 Oak St', unit: '' })).toBe('12 Oak St');
  });

  it('writes the city line as City, ST ZIP', () => {
    expect(formatCityLine({ city: 'Boston', state: 'MA', postalCode: '02110' })).toBe(
      'Boston, MA 02110',
    );
  });
});
