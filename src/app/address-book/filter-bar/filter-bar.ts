import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import {
  ADDRESS_TYPE_VALUES,
  ASSOCIATED_WITH_VALUES,
  AddressType,
  AssociatedWith,
} from '../address-entry';
import {
  AddressFilters,
  NO_ADDRESS_FILTERS,
  countChosenFilterValues,
  hasAnyActiveFilter,
  withValueToggled,
} from '../address-filtering';
import { CategoryMarker } from '../category-marker/category-marker';
import { VerificationFlag } from '../verification-flag/verification-flag';

/**
 * Search, filter chips, and the result count. On a computer the chips sit inline; on a phone
 * they collapse behind a Filters button into a bottom sheet.
 */
@Component({
  selector: 'app-filter-bar',
  imports: [CategoryMarker, VerificationFlag],
  styleUrl: './filter-bar.css',
  templateUrl: './filter-bar.html',
  host: { '(document:keydown.escape)': 'closeSheetAndRefocusFiltersButton()' },
})
export class FilterBar {
  private readonly injector = inject(Injector);
  private readonly filtersButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('filtersButton');
  private readonly sheetCloseButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('sheetCloseButton');

  readonly filters = model.required<AddressFilters>();
  readonly knownTags = input.required<readonly string[]>();
  readonly visibleEntryCount = input.required<number>();
  readonly totalEntryCount = input.required<number>();

  protected readonly associatedWithValues = ASSOCIATED_WITH_VALUES;
  protected readonly addressTypeValues = ADDRESS_TYPE_VALUES;
  protected readonly isSheetOpen = signal(false);
  protected readonly chosenFilterValueCount = computed(() =>
    countChosenFilterValues(this.filters()),
  );
  protected readonly isAnyFilterActive = computed(() => hasAnyActiveFilter(this.filters()));
  protected readonly resultCountText = computed(() => {
    const totalEntryCount = this.totalEntryCount();
    const totalCountWithNoun = `${totalEntryCount} ${totalEntryCount === 1 ? 'address' : 'addresses'}`;
    return this.isAnyFilterActive()
      ? `Showing ${this.visibleEntryCount()} of ${totalCountWithNoun}`
      : totalCountWithNoun;
  });

  protected updateSearchText(inputEvent: Event): void {
    const searchText = (inputEvent.target as HTMLInputElement).value;
    this.filters.update((currentFilters) => ({ ...currentFilters, searchText }));
  }

  protected toggleAssociatedWith(associatedWith: AssociatedWith): void {
    this.filters.update((currentFilters) => ({
      ...currentFilters,
      associatedWith: withValueToggled(currentFilters.associatedWith, associatedWith),
    }));
  }

  protected toggleType(addressType: AddressType): void {
    this.filters.update((currentFilters) => ({
      ...currentFilters,
      types: withValueToggled(currentFilters.types, addressType),
    }));
  }

  protected toggleTag(tag: string): void {
    this.filters.update((currentFilters) => ({
      ...currentFilters,
      tags: withValueToggled(currentFilters.tags, tag),
    }));
  }

  protected toggleNeedsVerificationOnly(): void {
    this.filters.update((currentFilters) => ({
      ...currentFilters,
      needsVerificationOnly: !currentFilters.needsVerificationOnly,
    }));
  }

  protected clearAllFilters(): void {
    this.filters.set(NO_ADDRESS_FILTERS);
  }

  protected openSheet(): void {
    this.isSheetOpen.set(true);
    afterNextRender(() => this.sheetCloseButton().nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected closeSheetAndRefocusFiltersButton(): void {
    if (!this.isSheetOpen()) {
      return;
    }
    this.isSheetOpen.set(false);
    this.filtersButton().nativeElement.focus();
  }
}
