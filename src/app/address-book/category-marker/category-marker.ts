import { Component, computed, input } from '@angular/core';
import { AddressType, AssociatedWith } from '../address-entry';

/**
 * Who markers are round and Type markers are square, so the two color sets can never be
 * mistaken for each other. Each class names the CSS token that holds its color.
 */
const MARKER_CLASS_NAMES_BY_CATEGORY: Record<AssociatedWith | AddressType, string> = {
  Emma: 'round-marker who-emma',
  Tony: 'round-marker who-tony',
  Both: 'round-marker who-both',
  Margo: 'round-marker who-margo',
  Family: 'square-marker type-family',
  Friend: 'square-marker type-friend',
  Other: 'square-marker type-other',
};

@Component({
  selector: 'app-category-marker',
  styleUrl: './category-marker.css',
  templateUrl: './category-marker.html',
})
export class CategoryMarker {
  readonly category = input.required<AssociatedWith | AddressType>();
  protected readonly markerClassNames = computed(
    () => MARKER_CLASS_NAMES_BY_CATEGORY[this.category()],
  );
}
