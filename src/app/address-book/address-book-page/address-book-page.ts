import {
  ApplicationRef,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { BrowserPrinter } from '../../browser-printer';
import { AddressEntry, AddressInput } from '../address-entry';
import {
  AddressFilters,
  AddressSortOrder,
  DEFAULT_ADDRESS_SORT_ORDER,
  NO_ADDRESS_FILTERS,
  describeActiveFilters,
  describeSortOrder,
  filterAddressEntries,
  filtersWithoutUnknownTags,
  hasAnyActiveFilter,
  listDistinctTags,
  sortAddressEntries,
} from '../address-filtering';
import { AddressFieldErrors, sortServerValidationMessages } from '../address-draft';
import { AddressFormPanel } from '../address-form-panel/address-form-panel';
import { AddressList } from '../address-list/address-list';
import { AddressPrintSheet } from '../address-print-sheet/address-print-sheet';
import {
  AddressBookNotSignedInError,
  AddressRepository,
  InvalidAddressError,
} from '../address-repository';
import { FilterBar } from '../filter-bar/filter-bar';

type AddressBookLoadState = 'loading' | 'loaded' | 'failed';

type AddressFormPanelState = { mode: 'add' } | { mode: 'edit'; entry: AddressEntry };

type FailedWriteOperation = { kind: 'save'; input: AddressInput } | { kind: 'delete' };

const TOAST_DISPLAY_MILLISECONDS = 2600;

/**
 * The address book screen. It owns the loaded entries and every piece of screen state
 * (filters, sort, the open form, errors), and hands slices of it to the child components.
 */
@Component({
  selector: 'app-address-book-page',
  imports: [AddressFormPanel, AddressList, AddressPrintSheet, FilterBar],
  styleUrl: './address-book-page.css',
  templateUrl: './address-book-page.html',
  host: { '(window:beforeprint)': 'refreshPrintedDateBeforePrinting()' },
})
export class AddressBookPage {
  private readonly addressRepository = inject(AddressRepository);
  private readonly browserPrinter = inject(BrowserPrinter);
  private readonly applicationRef = inject(ApplicationRef);
  private readonly injector = inject(Injector);

  private elementThatOpenedTheForm: HTMLElement | null = null;
  private toastTimeoutId: ReturnType<typeof setTimeout> | undefined;

  protected readonly entries = signal<AddressEntry[]>([]);
  protected readonly loadState = signal<AddressBookLoadState>('loading');
  protected readonly filters = signal<AddressFilters>(NO_ADDRESS_FILTERS);
  protected readonly sortOrder = signal<AddressSortOrder>(DEFAULT_ADDRESS_SORT_ORDER);
  protected readonly formPanelState = signal<AddressFormPanelState | null>(null);
  protected readonly isSaving = signal(false);
  protected readonly failedWriteOperation = signal<FailedWriteOperation | null>(null);
  protected readonly serverFieldErrors = signal<AddressFieldErrors>({});
  protected readonly serverMessagesForUnknownFields = signal<string[]>([]);
  protected readonly toastMessage = signal<string | null>(null);
  protected readonly printedOn = signal(new Date());

  protected readonly knownTags = computed(() => listDistinctTags(this.entries()));
  protected readonly visibleEntries = computed(() => {
    const filteredEntries = filterAddressEntries(this.entries(), this.filters());
    const sortedEntries = sortAddressEntries(filteredEntries, this.sortOrder());
    return sortedEntries;
  });
  protected readonly isAnyFilterActive = computed(() => hasAnyActiveFilter(this.filters()));
  protected readonly filterDescription = computed(() => describeActiveFilters(this.filters()));
  protected readonly sortDescription = computed(() => describeSortOrder(this.sortOrder()));
  protected readonly entryBeingEdited = computed(() => {
    const panelState = this.formPanelState();
    return panelState?.mode === 'edit' ? panelState.entry : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.toastTimeoutId));
    void this.loadAddressBook();
  }

  protected async loadAddressBook(): Promise<void> {
    this.loadState.set('loading');
    try {
      const loadedEntries = await this.addressRepository.loadAllAddresses();
      this.entries.set(loadedEntries);
      this.loadState.set('loaded');
    } catch (loadError) {
      if (!(loadError instanceof AddressBookNotSignedInError)) {
        this.loadState.set('failed');
      }
    }
  }

  protected openAddForm(): void {
    this.openFormPanel({ mode: 'add' });
  }

  protected openEditForm(entry: AddressEntry): void {
    this.openFormPanel({ mode: 'edit', entry });
  }

  protected closeFormPanelAndRestoreFocus(): void {
    this.formPanelState.set(null);
    this.clearWriteErrors();
    const elementToRefocus = this.elementThatOpenedTheForm;
    this.elementThatOpenedTheForm = null;
    afterNextRender(
      () => {
        if (elementToRefocus?.isConnected) {
          elementToRefocus.focus();
        }
      },
      { injector: this.injector },
    );
  }

  protected async saveAddress(input: AddressInput): Promise<void> {
    const panelState = this.formPanelState();
    if (panelState === null) {
      return;
    }
    this.isSaving.set(true);
    this.clearWriteErrors();
    try {
      if (panelState.mode === 'edit') {
        const updatedEntry = await this.addressRepository.updateAddress(panelState.entry.id, input);
        this.entries.update((currentEntries) =>
          currentEntries.map((entry) => (entry.id === updatedEntry.id ? updatedEntry : entry)),
        );
        this.showToast(`Saved ${updatedEntry.lastName}.`);
      } else {
        const createdEntry = await this.addressRepository.createAddress(input);
        this.entries.update((currentEntries) => [...currentEntries, createdEntry]);
        this.showToast(`Added ${createdEntry.lastName}.`);
      }
      this.closeFormPanelAndRestoreFocus();
    } catch (saveError) {
      this.showWriteError(saveError, { kind: 'save', input });
    } finally {
      this.isSaving.set(false);
    }
  }

  protected async deleteEntryBeingEdited(): Promise<void> {
    const entryToDelete = this.entryBeingEdited();
    if (entryToDelete === null) {
      return;
    }
    this.isSaving.set(true);
    this.clearWriteErrors();
    try {
      await this.addressRepository.deleteAddress(entryToDelete.id);
      this.entries.update((currentEntries) =>
        currentEntries.filter((entry) => entry.id !== entryToDelete.id),
      );
      this.filters.update((currentFilters) =>
        filtersWithoutUnknownTags(currentFilters, this.knownTags()),
      );
      this.showToast(`Deleted ${entryToDelete.lastName}.`);
      this.closeFormPanelAndRestoreFocus();
    } catch (deleteError) {
      this.showWriteError(deleteError, { kind: 'delete' });
    } finally {
      this.isSaving.set(false);
    }
  }

  protected retryFailedWriteOperation(): void {
    const failedOperation = this.failedWriteOperation();
    if (failedOperation?.kind === 'save') {
      void this.saveAddress(failedOperation.input);
    } else if (failedOperation?.kind === 'delete') {
      void this.deleteEntryBeingEdited();
    }
  }

  protected clearAllFilters(): void {
    this.filters.set(NO_ADDRESS_FILTERS);
  }

  protected openPrintDialog(): void {
    this.browserPrinter.openPrintDialog();
  }

  /**
   * Browsers fire beforeprint for the Print button and for Ctrl+P alike. Change detection
   * runs right away so the printout carries today's date, not the date the page was opened.
   */
  protected refreshPrintedDateBeforePrinting(): void {
    this.printedOn.set(new Date());
    this.applicationRef.tick();
  }

  private openFormPanel(panelState: AddressFormPanelState): void {
    this.elementThatOpenedTheForm =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.clearWriteErrors();
    this.formPanelState.set(panelState);
  }

  private clearWriteErrors(): void {
    this.failedWriteOperation.set(null);
    this.serverFieldErrors.set({});
    this.serverMessagesForUnknownFields.set([]);
  }

  private showWriteError(writeError: unknown, failedOperation: FailedWriteOperation): void {
    if (writeError instanceof AddressBookNotSignedInError) {
      return;
    }
    if (writeError instanceof InvalidAddressError) {
      const serverValidationMessages = sortServerValidationMessages(writeError.details);
      this.serverFieldErrors.set(serverValidationMessages.fieldErrors);
      this.serverMessagesForUnknownFields.set(serverValidationMessages.messagesForUnknownFields);
      return;
    }
    this.failedWriteOperation.set(failedOperation);
  }

  private showToast(message: string): void {
    clearTimeout(this.toastTimeoutId);
    this.toastMessage.set(message);
    this.toastTimeoutId = setTimeout(() => this.toastMessage.set(null), TOAST_DISPLAY_MILLISECONDS);
  }
}
