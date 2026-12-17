import { Component, computed, input, model, output } from '@angular/core';
import { AddressEntry } from '../address-entry';
import {
  ADDRESS_SORT_KEYS,
  ADDRESS_SORT_KEY_LABELS,
  AddressSortKey,
  AddressSortOrder,
  sortOrderAfterPressing,
} from '../address-filtering';
import { AddressBlock, formatAddressBlock } from '../address-formatting';
import { CategoryMarker } from '../category-marker/category-marker';
import { TagPile } from '../tag-pile/tag-pile';
import { VerificationFlag } from '../verification-flag/verification-flag';

interface DisplayedAddressEntry {
  entry: AddressEntry;
  addressBlock: AddressBlock;
}

type ColumnSortState = 'ascending' | 'descending' | 'none';

/**
 * The addresses as a table with sortable column headings on a computer, and as cards with
 * a row of sort labels on a phone. Pressing a row or card asks to open that entry's form.
 */
@Component({
  selector: 'app-address-list',
  imports: [CategoryMarker, TagPile, VerificationFlag],
  styleUrl: './address-list.css',
  templateUrl: './address-list.html',
})
export class AddressList {
  readonly entries = input.required<readonly AddressEntry[]>();
  readonly sortOrder = model.required<AddressSortOrder>();
  readonly entryOpened = output<AddressEntry>();

  protected readonly sortKeys = ADDRESS_SORT_KEYS;
  protected readonly sortKeyLabels = ADDRESS_SORT_KEY_LABELS;

  protected readonly displayedEntries = computed<DisplayedAddressEntry[]>(() =>
    this.entries().map((entry) => ({ entry, addressBlock: formatAddressBlock(entry) })),
  );

  protected columnSortState(sortKey: AddressSortKey): ColumnSortState {
    const currentSortOrder = this.sortOrder();
    return currentSortOrder.key === sortKey ? currentSortOrder.direction : 'none';
  }

  protected sortStripLabel(sortKey: AddressSortKey): string {
    const sortState = this.columnSortState(sortKey);
    const stateDescription = sortState === 'none' ? '' : `, currently ${sortState}`;
    return `Sort by ${this.sortKeyLabels[sortKey]}${stateDescription}`;
  }

  protected sortBy(pressedSortKey: AddressSortKey): void {
    this.sortOrder.update((currentSortOrder) =>
      sortOrderAfterPressing(currentSortOrder, pressedSortKey),
    );
  }

  /**
   * The whole row or card is pressable, but its tag pile has its own popover. The entry's
   * open button takes focus first, so focus can return to it when the form closes.
   */
  protected openEntryUnlessTagPileWasPressed(
    clickEvent: MouseEvent,
    entry: AddressEntry,
    openButton: HTMLButtonElement,
  ): void {
    const clickTarget = clickEvent.target as Element;
    if (clickTarget.closest('app-tag-pile')) {
      return;
    }
    openButton.focus({ preventScroll: true });
    this.entryOpened.emit(entry);
  }
}
