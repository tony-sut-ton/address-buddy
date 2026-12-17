import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AddressFilters, NO_ADDRESS_FILTERS } from '../address-filtering';
import { FilterBar } from './filter-bar';

describe('FilterBar', () => {
  let fixture: ComponentFixture<FilterBar>;
  let renderedBar: HTMLElement;
  let latestFilters: AddressFilters;

  async function renderBar(filters: AddressFilters = NO_ADDRESS_FILTERS): Promise<void> {
    fixture.componentRef.setInput('filters', filters);
    fixture.componentRef.setInput('knownTags', ['Christmas', 'Party']);
    fixture.componentRef.setInput('visibleEntryCount', 4);
    fixture.componentRef.setInput('totalEntryCount', 14);
    await fixture.whenStable();
  }

  /** The verification chip's icon has an SVG title, which is not part of the visible label. */
  function visibleChipLabel(chip: Element): string {
    const chipWithoutIcons = chip.cloneNode(true) as Element;
    chipWithoutIcons.querySelectorAll('svg').forEach((icon) => icon.remove());
    return chipWithoutIcons.textContent?.trim() ?? '';
  }

  function chipLabelled(label: string): HTMLButtonElement {
    const chips = Array.from(renderedBar.querySelectorAll<HTMLButtonElement>('.chip'));
    return chips.find((chip) => visibleChipLabel(chip) === label)!;
  }

  async function press(button: HTMLButtonElement): Promise<void> {
    button.click();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [FilterBar] }).compileComponents();
    fixture = TestBed.createComponent(FilterBar);
    renderedBar = fixture.nativeElement as HTMLElement;
    latestFilters = NO_ADDRESS_FILTERS;
    fixture.componentInstance.filters.subscribe((filters) => (latestFilters = filters));
  });

  it('shows a chip for every Who, Type, and known tag, plus needs verification', async () => {
    await renderBar();

    const chipLabels = Array.from(renderedBar.querySelectorAll('.chip')).map(visibleChipLabel);
    expect(chipLabels).toEqual([
      'Emma',
      'Tony',
      'Both',
      'Margo',
      'Family',
      'Friend',
      'Other',
      'Christmas',
      'Party',
      'Needs verification',
    ]);
  });

  it('gives Who chips round markers and Type chips square markers', async () => {
    await renderBar();

    expect(chipLabelled('Emma').querySelector('.round-marker.who-emma')).not.toBeNull();
    expect(chipLabelled('Family').querySelector('.square-marker.type-family')).not.toBeNull();
  });

  it('toggles chip values into and out of the filters', async () => {
    await renderBar();

    await press(chipLabelled('Emma'));
    await press(chipLabelled('Both'));
    await press(chipLabelled('Family'));
    await press(chipLabelled('Party'));
    await press(chipLabelled('Needs verification'));

    expect(latestFilters).toEqual({
      searchText: '',
      associatedWith: ['Emma', 'Both'],
      types: ['Family'],
      tags: ['Party'],
      needsVerificationOnly: true,
    });
    expect(chipLabelled('Emma').getAttribute('aria-pressed')).toBe('true');

    await press(chipLabelled('Emma'));

    expect(latestFilters.associatedWith).toEqual(['Both']);
    expect(chipLabelled('Emma').getAttribute('aria-pressed')).toBe('false');
  });

  it('updates the search text as the visitor types', async () => {
    await renderBar();
    const searchInput = renderedBar.querySelector<HTMLInputElement>('input[type="search"]')!;

    searchInput.value = 'oak';
    searchInput.dispatchEvent(new Event('input'));

    expect(latestFilters.searchText).toBe('oak');
  });

  it('shows the total when nothing is filtered, and "Showing X of Y" with Clear all otherwise', async () => {
    await renderBar();
    expect(renderedBar.querySelector('.result-count')?.textContent).toBe('14 addresses');
    expect(renderedBar.querySelector('.summary .link-button')).toBeNull();

    await renderBar({ ...NO_ADDRESS_FILTERS, types: ['Family'] });
    expect(renderedBar.querySelector('.result-count')?.textContent).toBe(
      'Showing 4 of 14 addresses',
    );

    await press(renderedBar.querySelector<HTMLButtonElement>('.summary .link-button')!);
    expect(latestFilters).toEqual(NO_ADDRESS_FILTERS);
  });

  it('counts chosen filters on the phone Filters button', async () => {
    await renderBar({ ...NO_ADDRESS_FILTERS, types: ['Family'], tags: ['Party'] });

    expect(renderedBar.querySelector('.filters-button .badge')?.textContent).toBe('2');
  });

  it('opens the phone filter sheet and closes it on Escape, returning focus to Filters', async () => {
    document.body.appendChild(renderedBar);
    await renderBar();
    const filtersButton = renderedBar.querySelector<HTMLButtonElement>('.filters-button')!;
    // jsdom never matches the phone media query, so show the button as a phone would.
    filtersButton.style.display = 'inline-flex';

    await press(filtersButton);
    expect(renderedBar.querySelector('.filter-sheet')?.classList).toContain('open');
    expect(filtersButton.getAttribute('aria-expanded')).toBe('true');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();

    expect(renderedBar.querySelector('.filter-sheet')?.classList).not.toContain('open');
    expect(document.activeElement).toBe(filtersButton);
    renderedBar.remove();
  });
});
