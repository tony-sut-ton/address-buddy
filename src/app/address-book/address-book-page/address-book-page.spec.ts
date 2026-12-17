import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrowserPrinter } from '../../browser-printer';
import { FakeBrowserPrinter } from '../../fake-browser-printer';
import {
  AddressRepository,
  AddressServerUnreachableError,
  InvalidAddressError,
} from '../address-repository';
import { FakeAddressRepository } from '../fake-address-repository';
import { createTestAddressEntry } from '../test-address-entries';
import { AddressBookPage } from './address-book-page';

describe('AddressBookPage', () => {
  const adler = createTestAddressEntry({ id: 'adler', lastName: 'Adler', tags: ['Christmas'] });
  const baker = createTestAddressEntry({
    id: 'baker',
    lastName: 'Baker',
    firstNames: 'Dana',
    associatedWith: 'Emma',
    type: 'Friend',
    tags: ['Party'],
    needsVerification: true,
  });
  let fakeAddressRepository: FakeAddressRepository;
  let fakeBrowserPrinter: FakeBrowserPrinter;
  let fixture: ComponentFixture<AddressBookPage>;
  let renderedPage: HTMLElement;

  async function renderPage(): Promise<void> {
    fixture = TestBed.createComponent(AddressBookPage);
    renderedPage = fixture.nativeElement as HTMLElement;
    document.body.appendChild(renderedPage);
    await fixture.whenStable();
  }

  function listedLastNames(): string[] {
    const lastNameButtons = renderedPage.querySelectorAll('tbody .open-entry-button');
    return Array.from(lastNameButtons).map((button) => button.textContent?.trim() ?? '');
  }

  function buttonLabelled(label: string, container: ParentNode = renderedPage): HTMLButtonElement {
    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('button'));
    return buttons.find((button) => button.textContent?.trim() === label)!;
  }

  async function press(element: HTMLElement): Promise<void> {
    element.click();
    await fixture.whenStable();
  }

  async function openEditFormFor(lastName: string): Promise<void> {
    const rows = Array.from(renderedPage.querySelectorAll<HTMLElement>('tbody tr'));
    const row = rows.find((candidate) => candidate.textContent?.includes(lastName))!;
    await press(row.querySelector<HTMLElement>('.address-block')!);
  }

  function formPanel(): HTMLElement | null {
    return renderedPage.querySelector('app-address-form-panel');
  }

  async function enterFormValue(fieldName: string, value: string): Promise<void> {
    const field = formPanel()!.querySelector<HTMLInputElement | HTMLSelectElement>(
      `#address-form-${fieldName}`,
    )!;
    field.value = value;
    field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? 'change' : 'input'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    fakeAddressRepository = new FakeAddressRepository();
    fakeAddressRepository.storedEntries = [baker, adler];
    fakeBrowserPrinter = new FakeBrowserPrinter();
    await TestBed.configureTestingModule({
      imports: [AddressBookPage],
      providers: [
        { provide: AddressRepository, useValue: fakeAddressRepository },
        { provide: BrowserPrinter, useValue: fakeBrowserPrinter },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    renderedPage.remove();
  });

  it('loads the book and lists it by last name, A to Z', async () => {
    await renderPage();

    expect(listedLastNames()).toEqual(['Adler', 'Baker']);
  });

  it('reverses the list when the Last name heading is pressed', async () => {
    await renderPage();

    await press(buttonLabelled('Last name', renderedPage.querySelector('thead')!));

    expect(listedLastNames()).toEqual(['Baker', 'Adler']);
  });

  it('filters the list when a chip is pressed', async () => {
    await renderPage();

    await press(buttonLabelled('Emma', renderedPage.querySelector('app-filter-bar')!));

    expect(listedLastNames()).toEqual(['Baker']);
    expect(renderedPage.querySelector('.result-count')?.textContent).toBe(
      'Showing 1 of 2 addresses',
    );
  });

  it('explains when the filters match nothing, and clears them on request', async () => {
    await renderPage();
    await press(buttonLabelled('Margo', renderedPage.querySelector('app-filter-bar')!));

    expect(renderedPage.querySelector('.empty-state h2')?.textContent).toBe(
      'No addresses match these filters.',
    );
    await press(buttonLabelled('Clear all', renderedPage.querySelector('.empty-state')!));

    expect(listedLastNames()).toEqual(['Adler', 'Baker']);
  });

  it('invites adding the first address when the book is empty', async () => {
    fakeAddressRepository.storedEntries = [];
    await renderPage();

    expect(renderedPage.querySelector('.empty-state h2')?.textContent).toBe(
      'Your address book is empty.',
    );
  });

  it('shows a Try again banner when the book cannot be loaded', async () => {
    fakeAddressRepository.nextLoadError = new AddressServerUnreachableError('offline');
    await renderPage();

    expect(renderedPage.querySelector('[role="alert"]')?.textContent).toContain(
      "Couldn't reach the server.",
    );
    await press(buttonLabelled('Try again'));

    expect(listedLastNames()).toEqual(['Adler', 'Baker']);
  });

  it('opens the edit form when a row is pressed', async () => {
    await renderPage();

    await openEditFormFor('Baker');

    expect(formPanel()?.querySelector('h2')?.textContent).toBe('Edit address');
    expect(formPanel()?.querySelector<HTMLInputElement>('#address-form-lastName')?.value).toBe(
      'Baker',
    );
  });

  it('opens an empty form from Add New, and adds the saved address to the list', async () => {
    await renderPage();
    await press(buttonLabelled('Add New', renderedPage.querySelector('.top-bar')!));
    expect(formPanel()?.querySelector('h2')?.textContent).toBe('Add address');

    await enterFormValue('lastName', 'Cohen');
    await enterFormValue('street', '88 Pine Rd');
    await enterFormValue('city', 'Chicago');
    await enterFormValue('state', 'IL');
    await enterFormValue('postalCode', '60601');
    await enterFormValue('associatedWith', 'Both');
    await enterFormValue('type', 'Family');
    await press(buttonLabelled('Save', formPanel()!));

    expect(formPanel()).toBeNull();
    expect(fakeAddressRepository.savedInputs[0]).toMatchObject({
      lastName: 'Cohen',
      city: 'Chicago',
    });
    expect(listedLastNames()).toEqual(['Adler', 'Baker', 'Cohen']);
    expect(renderedPage.querySelector('.toast')?.textContent).toBe('Added Cohen.');
  });

  it('returns focus to the row when the form is cancelled', async () => {
    await renderPage();
    await openEditFormFor('Baker');

    await press(buttonLabelled('Cancel', formPanel()!));

    expect(formPanel()).toBeNull();
    expect(document.activeElement?.textContent?.trim()).toBe('Baker');
  });

  describe('delete confirmation flow', () => {
    it('deletes only after the second Delete, then closes the form and confirms', async () => {
      await renderPage();
      await openEditFormFor('Baker');

      await press(buttonLabelled('Delete', formPanel()!));
      expect(fakeAddressRepository.deletedIds).toEqual([]);
      expect(formPanel()?.textContent).toContain('Delete Dana Baker? This can’t be undone.');

      await press(formPanel()!.querySelector<HTMLElement>('.delete-confirmation .solid-danger')!);

      expect(fakeAddressRepository.deletedIds).toEqual(['baker']);
      expect(formPanel()).toBeNull();
      expect(listedLastNames()).toEqual(['Adler']);
      expect(renderedPage.querySelector('.toast')?.textContent).toBe('Deleted Baker.');
    });

    it('drops a tag filter whose last address was deleted', async () => {
      await renderPage();
      await press(buttonLabelled('Party', renderedPage.querySelector('app-filter-bar')!));
      await openEditFormFor('Baker');

      await press(buttonLabelled('Delete', formPanel()!));
      await press(formPanel()!.querySelector<HTMLElement>('.delete-confirmation .solid-danger')!);

      expect(listedLastNames()).toEqual(['Adler']);
    });

    it('keeps the form open with Try again when the delete cannot reach the server', async () => {
      await renderPage();
      await openEditFormFor('Baker');
      fakeAddressRepository.nextWriteError = new AddressServerUnreachableError('offline');

      await press(buttonLabelled('Delete', formPanel()!));
      await press(formPanel()!.querySelector<HTMLElement>('.delete-confirmation .solid-danger')!);

      expect(formPanel()?.textContent).toContain(
        "Couldn't reach the server. Your changes were not saved.",
      );
      await press(buttonLabelled('Try again', formPanel()!));

      expect(fakeAddressRepository.deletedIds).toEqual(['baker']);
      expect(formPanel()).toBeNull();
    });
  });

  it('shows the server’s field messages when a save is rejected', async () => {
    await renderPage();
    await openEditFormFor('Baker');
    fakeAddressRepository.nextWriteError = new InvalidAddressError([
      { field: 'city', message: 'City is too long.' },
    ]);

    await press(buttonLabelled('Save', formPanel()!));

    expect(formPanel()?.querySelector('#address-form-city-error')?.textContent).toBe(
      'City is too long.',
    );
  });

  it('opens the browser print dialog from the Print button', async () => {
    await renderPage();

    await press(buttonLabelled('Print', renderedPage.querySelector('.top-bar')!));

    expect(fakeBrowserPrinter.printDialogOpenCount).toBe(1);
  });

  it('prints exactly the filtered and sorted list that is on screen', async () => {
    await renderPage();
    await press(buttonLabelled('Emma', renderedPage.querySelector('app-filter-bar')!));

    const printSheet = renderedPage.querySelector('app-address-print-sheet')!;
    expect(printSheet.querySelector('.print-title')?.textContent).toBe('AddressBuddy: Emma');
    expect(printSheet.querySelectorAll('tr.printed-entry')).toHaveLength(1);
    expect(printSheet.querySelector('tr.printed-entry')?.textContent).toContain('Baker');
  });
});
