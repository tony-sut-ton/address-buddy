import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AddressInput } from '../address-entry';
import { createTestAddressEntry } from '../test-address-entries';
import { AddressFormPanel } from './address-form-panel';

describe('AddressFormPanel', () => {
  const baker = createTestAddressEntry({
    lastName: 'Baker',
    firstNames: 'Dana',
    street: '9 Elm Ave',
    unit: '#3',
    city: 'Austin',
    state: 'TX',
    postalCode: '78701',
    associatedWith: 'Emma',
    type: 'Friend',
    tags: ['Party'],
  });
  let fixture: ComponentFixture<AddressFormPanel>;
  let renderedPanel: HTMLElement;
  let requestedSaves: AddressInput[];
  let deleteRequestCount: number;

  async function renderPanel(entryBeingEdited = createTestAddressEntry()): Promise<void> {
    fixture.componentRef.setInput('entryBeingEdited', entryBeingEdited);
    fixture.componentRef.setInput('knownTags', ['Christmas', 'Party']);
    await fixture.whenStable();
  }

  async function renderEmptyPanel(): Promise<void> {
    fixture.componentRef.setInput('entryBeingEdited', null);
    fixture.componentRef.setInput('knownTags', []);
    await fixture.whenStable();
  }

  function fieldInput(fieldName: string): HTMLInputElement | HTMLSelectElement {
    return renderedPanel.querySelector(`#address-form-${fieldName}`)!;
  }

  function errorMessageFor(fieldName: string): string | undefined {
    return (
      renderedPanel.querySelector(`#address-form-${fieldName}-error`)?.textContent ?? undefined
    );
  }

  function buttonLabelled(label: string): HTMLButtonElement {
    const buttons = Array.from(renderedPanel.querySelectorAll<HTMLButtonElement>('button'));
    return buttons.find((button) => button.textContent?.trim() === label)!;
  }

  async function submitForm(): Promise<void> {
    renderedPanel.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }

  async function enterText(fieldName: string, text: string): Promise<void> {
    const input = fieldInput(fieldName);
    input.value = text;
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AddressFormPanel] }).compileComponents();
    fixture = TestBed.createComponent(AddressFormPanel);
    renderedPanel = fixture.nativeElement as HTMLElement;
    document.body.appendChild(renderedPanel);
    requestedSaves = [];
    deleteRequestCount = 0;
    fixture.componentInstance.saveRequested.subscribe((input) => requestedSaves.push(input));
    fixture.componentInstance.deleteRequested.subscribe(() => deleteRequestCount++);
  });

  afterEach(() => {
    renderedPanel.remove();
  });

  it('asks for first names before the last name, and focuses first names on opening', async () => {
    await renderEmptyPanel();

    const fieldLabels = Array.from(renderedPanel.querySelectorAll('.field > label')).map((label) =>
      label.textContent?.trim(),
    );
    expect(fieldLabels.slice(0, 2)).toEqual(['First name(s)', 'Last name *']);
    expect(document.activeElement).toBe(fieldInput('firstNames'));
  });

  it('titles an empty form "Add address" and offers no Delete', async () => {
    await renderEmptyPanel();

    expect(renderedPanel.querySelector('h2')?.textContent).toBe('Add address');
    expect(buttonLabelled('Delete')).toBeUndefined();
  });

  it('fills the form from the entry being edited', async () => {
    await renderPanel(baker);

    expect(renderedPanel.querySelector('h2')?.textContent).toBe('Edit address');
    expect(fieldInput('firstNames').value).toBe('Dana');
    expect(fieldInput('lastName').value).toBe('Baker');
    expect(fieldInput('state').value).toBe('TX');
    expect(fieldInput('associatedWith').value).toBe('Emma');
    expect(fieldInput('type').value).toBe('Friend');
    expect(renderedPanel.querySelector('.chosen-tag')?.textContent).toContain('Party');
  });

  it('shows a message beside each missing required field and focuses the first one', async () => {
    await renderEmptyPanel();
    await enterText('firstNames', 'Dana');

    await submitForm();

    expect(requestedSaves).toEqual([]);
    expect(errorMessageFor('lastName')).toBe('Enter a last name.');
    expect(errorMessageFor('street')).toBe('Enter a street address.');
    expect(errorMessageFor('postalCode')).toBe('Enter a 5-digit ZIP code.');
    expect(errorMessageFor('associatedWith')).toBe('Choose who this is associated with.');
    expect(errorMessageFor('firstNames')).toBeUndefined();
    expect(fieldInput('lastName').getAttribute('aria-invalid')).toBe('true');
    expect(fieldInput('lastName').getAttribute('aria-describedby')).toBe(
      'address-form-lastName-error',
    );
    expect(document.activeElement).toBe(fieldInput('lastName'));
  });

  it('asks to save the trimmed address once it is valid', async () => {
    await renderEmptyPanel();
    await enterText('firstNames', ' Ada ');
    await enterText('lastName', 'Okafor');
    await enterText('street', '4 Hill St');
    await enterText('city', 'Atlanta');
    await enterText('state', 'GA');
    await enterText('postalCode', '30303');
    await enterText('associatedWith', 'Tony');
    await enterText('type', 'Friend');

    await submitForm();

    expect(requestedSaves).toEqual([
      {
        firstNames: 'Ada',
        lastName: 'Okafor',
        street: '4 Hill St',
        unit: '',
        city: 'Atlanta',
        state: 'GA',
        postalCode: '30303',
        associatedWith: 'Tony',
        type: 'Friend',
        tags: [],
        needsVerification: false,
      },
    ]);
  });

  it('shows messages from the server next to their fields', async () => {
    await renderPanel(baker);
    fixture.componentRef.setInput('serverFieldErrors', { postalCode: 'ZIP must be 5 digits.' });
    fixture.componentRef.setInput('serverMessagesForUnknownFields', ['Something else.']);
    await fixture.whenStable();

    expect(errorMessageFor('postalCode')).toBe('ZIP must be 5 digits.');
    expect(renderedPanel.textContent).toContain('Something else.');
  });

  it('shows the unreachable-server banner with Try again', async () => {
    let retryRequestCount = 0;
    fixture.componentInstance.retryRequested.subscribe(() => retryRequestCount++);
    await renderPanel(baker);
    fixture.componentRef.setInput('isServerUnreachable', true);
    await fixture.whenStable();

    const banner = renderedPanel.querySelector('[role="alert"]')!;
    expect(banner.textContent).toContain("Couldn't reach the server. Your changes were not saved.");
    banner.querySelector('button')!.click();

    expect(retryRequestCount).toBe(1);
  });

  describe('delete confirmation', () => {
    it('asks before deleting, naming the person', async () => {
      await renderPanel(baker);

      buttonLabelled('Delete').click();
      await fixture.whenStable();

      expect(renderedPanel.querySelector('.delete-confirmation p')?.textContent).toBe(
        'Delete Dana Baker? This can’t be undone.',
      );
      expect(deleteRequestCount).toBe(0);
      expect(document.activeElement).toBe(buttonLabelled('Keep it'));
    });

    it('goes back to the normal buttons when Keep it is pressed', async () => {
      await renderPanel(baker);
      buttonLabelled('Delete').click();
      await fixture.whenStable();

      buttonLabelled('Keep it').click();
      await fixture.whenStable();

      expect(renderedPanel.querySelector('.delete-confirmation')).toBeNull();
      expect(buttonLabelled('Save')).toBeDefined();
      expect(deleteRequestCount).toBe(0);
    });

    it('asks to delete only after the confirmation Delete is pressed', async () => {
      await renderPanel(baker);
      buttonLabelled('Delete').click();
      await fixture.whenStable();

      renderedPanel.querySelector<HTMLButtonElement>('.delete-confirmation .solid-danger')!.click();

      expect(deleteRequestCount).toBe(1);
    });
  });

  it('asks to close on Escape', async () => {
    let closeRequestCount = 0;
    fixture.componentInstance.closeRequested.subscribe(() => closeRequestCount++);
    await renderPanel(baker);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(closeRequestCount).toBe(1);
  });
});
