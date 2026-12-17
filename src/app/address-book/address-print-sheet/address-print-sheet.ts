import { Component, computed, input } from '@angular/core';
import { AddressEntry } from '../address-entry';
import { formatAddressBlock } from '../address-formatting';

/**
 * What reaches paper: a two-column table of the entries currently on screen. It is hidden on
 * screen and is the only thing shown when printing. Its heading sits in the table head, which
 * browsers repeat at the top of every printed page.
 */
@Component({
  selector: 'app-address-print-sheet',
  styleUrl: './address-print-sheet.css',
  templateUrl: './address-print-sheet.html',
})
export class AddressPrintSheet {
  readonly entries = input.required<readonly AddressEntry[]>();
  readonly filterDescription = input.required<string>();
  readonly sortDescription = input.required<string>();
  readonly printedOn = input.required<Date>();

  protected readonly printedRows = computed(() =>
    this.entries().map((entry) => ({ entry, addressBlock: formatAddressBlock(entry) })),
  );
  protected readonly printedDateText = computed(() =>
    this.printedOn().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
  );
  protected readonly entryCountText = computed(() => {
    const entryCount = this.entries().length;
    return `${entryCount} ${entryCount === 1 ? 'address' : 'addresses'}`;
  });
  protected readonly hasFlaggedEntry = computed(() =>
    this.entries().some((entry) => entry.needsVerification),
  );
}
