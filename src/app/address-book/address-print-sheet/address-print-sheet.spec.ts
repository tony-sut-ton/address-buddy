import { ComponentFixture, TestBed } from '@angular/core/testing';
import { createTestAddressEntry } from '../test-address-entries';
import { AddressPrintSheet } from './address-print-sheet';

describe('AddressPrintSheet', () => {
  const adler = createTestAddressEntry({ lastName: 'Adler', firstNames: 'Ruth & Sam' });
  const baker = createTestAddressEntry({
    lastName: 'Baker',
    firstNames: 'Dana',
    street: '9 Elm Ave',
    unit: '#3',
    city: 'Austin',
    state: 'TX',
    postalCode: '78701',
    needsVerification: true,
  });
  let fixture: ComponentFixture<AddressPrintSheet>;
  let renderedSheet: HTMLElement;

  async function renderSheet(entries = [adler, baker]): Promise<void> {
    fixture.componentRef.setInput('entries', entries);
    fixture.componentRef.setInput('filterDescription', 'Family, Christmas');
    fixture.componentRef.setInput('sortDescription', 'sorted by last name');
    fixture.componentRef.setInput('printedOn', new Date(2026, 11, 17));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AddressPrintSheet] }).compileComponents();
    fixture = TestBed.createComponent(AddressPrintSheet);
    renderedSheet = fixture.nativeElement as HTMLElement;
  });

  it('puts the heading, filters, and print date in the table head so it repeats on every page', async () => {
    await renderSheet();

    const tableHead = renderedSheet.querySelector('thead')!;
    expect(tableHead.querySelector('.print-title')?.textContent).toBe(
      'AddressBuddy: Family, Christmas',
    );
    expect(tableHead.querySelector('.printed-date')?.textContent).toBe('Printed December 17, 2026');
    expect(tableHead.querySelector('.print-subtitle')?.textContent).toBe(
      '2 addresses, sorted by last name',
    );
  });

  it('has exactly two columns, Last name and Address', async () => {
    await renderSheet();

    const columnHeadings = Array.from(renderedSheet.querySelectorAll('.column-headings th')).map(
      (heading) => heading.textContent,
    );
    expect(columnHeadings).toEqual(['Last name', 'Address']);
    expect(renderedSheet.querySelectorAll('col')).toHaveLength(2);
  });

  it('prints one row per entry with the same three-line block as the screen', async () => {
    await renderSheet();

    const printedRows = renderedSheet.querySelectorAll('tbody tr.printed-entry');
    expect(printedRows).toHaveLength(2);
    const bakerCells = printedRows[1].querySelectorAll('td');
    expect(bakerCells).toHaveLength(2);
    const bakerAddressLines = Array.from(bakerCells[1].querySelectorAll('div')).map(
      (line) => line.textContent,
    );
    expect(bakerAddressLines).toEqual(['Dana Baker', '9 Elm Ave #3', 'Austin, TX 78701']);
  });

  it('marks flagged entries with ⚠ and explains the mark', async () => {
    await renderSheet();

    const printedRows = renderedSheet.querySelectorAll('tbody tr.printed-entry');
    expect(printedRows[0].querySelector('.printed-flag')).toBeNull();
    expect(printedRows[1].querySelector('.printed-last-name')?.textContent?.trim()).toBe('⚠ Baker');
    expect(renderedSheet.querySelector('tfoot')?.textContent?.trim()).toBe(
      '⚠ = needs verification',
    );
  });

  it('leaves out the ⚠ legend when nothing printed is flagged', async () => {
    await renderSheet([adler]);

    expect(renderedSheet.querySelector('tfoot')).toBeNull();
    expect(renderedSheet.querySelector('.print-subtitle')?.textContent).toBe(
      '1 address, sorted by last name',
    );
  });
});
