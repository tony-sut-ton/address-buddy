import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AddressEntry } from '../address-entry';
import { AddressSortOrder, DEFAULT_ADDRESS_SORT_ORDER } from '../address-filtering';
import { createTestAddressEntry } from '../test-address-entries';
import { AddressList } from './address-list';

describe('AddressList', () => {
  const adler = createTestAddressEntry({ lastName: 'Adler', tags: ['Christmas', 'Party'] });
  const baker = createTestAddressEntry({
    lastName: 'Baker',
    firstNames: 'Dana',
    associatedWith: 'Emma',
    type: 'Friend',
    needsVerification: true,
  });
  let fixture: ComponentFixture<AddressList>;
  let renderedList: HTMLElement;
  let openedEntries: AddressEntry[];

  async function renderList(entries: AddressEntry[], sortOrder: AddressSortOrder): Promise<void> {
    fixture.componentRef.setInput('entries', entries);
    fixture.componentRef.setInput('sortOrder', sortOrder);
    await fixture.whenStable();
  }

  function columnHeading(label: string): HTMLTableCellElement {
    const headings = Array.from(renderedList.querySelectorAll<HTMLTableCellElement>('thead th'));
    return headings.find((heading) => heading.textContent?.trim() === label)!;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AddressList] }).compileComponents();
    fixture = TestBed.createComponent(AddressList);
    renderedList = fixture.nativeElement as HTMLElement;
    openedEntries = [];
    fixture.componentInstance.entryOpened.subscribe((entry) => openedEntries.push(entry));
  });

  it('marks the active sort column and reverses it when its heading is pressed again', async () => {
    let latestSortOrder: AddressSortOrder | undefined;
    fixture.componentInstance.sortOrder.subscribe((sortOrder) => (latestSortOrder = sortOrder));
    await renderList([adler, baker], DEFAULT_ADDRESS_SORT_ORDER);
    expect(columnHeading('Last name').getAttribute('aria-sort')).toBe('ascending');
    expect(columnHeading('Who').getAttribute('aria-sort')).toBe('none');

    columnHeading('Last name').querySelector('button')!.click();
    await fixture.whenStable();

    expect(latestSortOrder).toEqual({ key: 'lastName', direction: 'descending' });
    expect(columnHeading('Last name').getAttribute('aria-sort')).toBe('descending');
  });

  it('sorts by a new column, A to Z, when another heading is pressed', async () => {
    let latestSortOrder: AddressSortOrder | undefined;
    fixture.componentInstance.sortOrder.subscribe((sortOrder) => (latestSortOrder = sortOrder));
    await renderList([adler, baker], DEFAULT_ADDRESS_SORT_ORDER);

    columnHeading('Address').querySelector('button')!.click();
    await fixture.whenStable();

    expect(latestSortOrder).toEqual({ key: 'address', direction: 'ascending' });
  });

  it('offers the same four sort choices as phone labels', async () => {
    await renderList([adler], { key: 'type', direction: 'descending' });

    const sortStripButtons = Array.from(
      renderedList.querySelectorAll<HTMLButtonElement>('.sort-strip-button'),
    );

    expect(sortStripButtons.map((button) => button.textContent?.trim())).toEqual([
      'Last name',
      'Address',
      'Who',
      'Type',
    ]);
    expect(sortStripButtons[3].getAttribute('data-sort-state')).toBe('descending');
    expect(sortStripButtons[3].getAttribute('aria-label')).toBe(
      'Sort by Type, currently descending',
    );
  });

  it('shows each address as a three-line block with color-coded Who and Type', async () => {
    await renderList([baker], DEFAULT_ADDRESS_SORT_ORDER);

    const firstRow = renderedList.querySelector('tbody tr')!;
    const addressLines = Array.from(firstRow.querySelectorAll('.address-block div')).map(
      (line) => line.textContent,
    );
    expect(addressLines).toEqual(['Dana Baker', '12 Oak St', 'Madison, WI 53703']);
    expect(firstRow.querySelector('.round-marker.who-emma')).not.toBeNull();
    expect(firstRow.querySelector('.square-marker.type-friend')).not.toBeNull();
    expect(firstRow.classList).toContain('flagged');
    expect(firstRow.querySelector('app-verification-flag')).not.toBeNull();
  });

  it('asks to open an entry when its row is pressed', async () => {
    await renderList([adler, baker], DEFAULT_ADDRESS_SORT_ORDER);

    const bakerRow = renderedList.querySelectorAll<HTMLTableRowElement>('tbody tr')[1];
    bakerRow.querySelector<HTMLElement>('.address-block')!.click();

    expect(openedEntries).toEqual([baker]);
    expect(document.activeElement).toBe(bakerRow.querySelector('.open-entry-button'));
  });

  it('asks to open an entry when its card is pressed', async () => {
    await renderList([adler], DEFAULT_ADDRESS_SORT_ORDER);

    renderedList.querySelector<HTMLElement>('.address-card')!.click();

    expect(openedEntries).toEqual([adler]);
  });

  it('does not open the entry when its tag pile is pressed', async () => {
    await renderList([adler], DEFAULT_ADDRESS_SORT_ORDER);

    renderedList.querySelector<HTMLButtonElement>('tbody app-tag-pile button')!.click();

    expect(openedEntries).toEqual([]);
  });
});
