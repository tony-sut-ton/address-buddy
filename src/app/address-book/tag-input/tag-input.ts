import { Component, computed, input, model, signal } from '@angular/core';
import { findTagSuggestions, resolveTagSpelling, tagsWithTagAdded } from '../tag-suggestions';

let nextTagInputNumber = 1;

/**
 * A chip field that autocompletes from tags already in the book. It follows the WAI-ARIA
 * combobox pattern: focus stays in the text box, and aria-activedescendant points at the
 * highlighted suggestion.
 */
@Component({
  selector: 'app-tag-input',
  styleUrl: './tag-input.css',
  templateUrl: './tag-input.html',
})
export class TagInput {
  readonly tags = model.required<string[]>();
  readonly knownTags = input.required<readonly string[]>();
  readonly inputId = input.required<string>();

  protected readonly suggestionListId = `tag-suggestions-${nextTagInputNumber++}`;
  protected readonly typedText = signal('');
  protected readonly isSuggestionListOpen = signal(false);
  protected readonly highlightedSuggestionIndex = signal(-1);

  protected readonly suggestions = computed(() =>
    findTagSuggestions(this.knownTags(), this.typedText(), this.tags()),
  );
  protected readonly isSuggestionListShown = computed(
    () => this.isSuggestionListOpen() && this.suggestions().length > 0,
  );
  protected readonly highlightedSuggestionId = computed(() => {
    const highlightedIndex = this.highlightedSuggestionIndex();
    const hasHighlight = this.isSuggestionListShown() && highlightedIndex >= 0;
    return hasHighlight ? this.suggestionOptionId(highlightedIndex) : null;
  });

  protected suggestionOptionId(suggestionIndex: number): string {
    return `${this.suggestionListId}-option-${suggestionIndex}`;
  }

  protected updateTypedTextAndOpenSuggestions(inputEvent: Event): void {
    const typedValue = (inputEvent.target as HTMLInputElement).value;
    this.typedText.set(typedValue);
    this.highlightedSuggestionIndex.set(-1);
    this.isSuggestionListOpen.set(typedValue.trim() !== '');
  }

  protected handleKeyDown(keyboardEvent: KeyboardEvent): void {
    switch (keyboardEvent.key) {
      case 'ArrowDown':
        keyboardEvent.preventDefault();
        this.moveHighlight(1);
        break;
      case 'ArrowUp':
        keyboardEvent.preventDefault();
        this.moveHighlight(-1);
        break;
      case 'Enter':
        this.addHighlightedOrTypedTag(keyboardEvent);
        break;
      case ',':
        keyboardEvent.preventDefault();
        this.addTypedTag();
        break;
      case 'Escape':
        this.closeSuggestionList(keyboardEvent);
        break;
      case 'Backspace':
        this.removeLastTagWhenInputIsEmpty();
        break;
    }
  }

  protected addSuggestedTag(suggestedTag: string): void {
    this.addTagAndClearTypedText(suggestedTag);
  }

  protected addTypedTagWhenLeavingInput(): void {
    this.isSuggestionListOpen.set(false);
    this.addTypedTag();
  }

  protected removeTag(removedTag: string): void {
    this.tags.update((currentTags) => currentTags.filter((tag) => tag !== removedTag));
  }

  private moveHighlight(step: 1 | -1): void {
    this.isSuggestionListOpen.set(true);
    const suggestionCount = this.suggestions().length;
    if (suggestionCount === 0) {
      return;
    }
    const currentIndex = this.highlightedSuggestionIndex();
    const startingIndex = currentIndex === -1 && step === -1 ? 0 : currentIndex;
    const nextIndex = (startingIndex + step + suggestionCount) % suggestionCount;
    this.highlightedSuggestionIndex.set(nextIndex);
  }

  private addHighlightedOrTypedTag(enterEvent: KeyboardEvent): void {
    const highlightedId = this.highlightedSuggestionId();
    if (highlightedId !== null) {
      enterEvent.preventDefault();
      const highlightedTag = this.suggestions()[this.highlightedSuggestionIndex()];
      this.addTagAndClearTypedText(highlightedTag);
      return;
    }
    if (this.typedText().trim() !== '') {
      enterEvent.preventDefault();
      this.addTypedTag();
    }
  }

  private addTypedTag(): void {
    const resolvedTag = resolveTagSpelling(this.typedText(), this.knownTags());
    this.addTagAndClearTypedText(resolvedTag);
  }

  private addTagAndClearTypedText(addedTag: string): void {
    if (addedTag !== '') {
      this.tags.update((currentTags) => tagsWithTagAdded(currentTags, addedTag));
    }
    this.typedText.set('');
    this.highlightedSuggestionIndex.set(-1);
    this.isSuggestionListOpen.set(false);
  }

  /** Only swallows Escape when it closes the list, so a second Escape closes the form. */
  private closeSuggestionList(escapeEvent: KeyboardEvent): void {
    if (!this.isSuggestionListShown()) {
      return;
    }
    escapeEvent.stopPropagation();
    this.isSuggestionListOpen.set(false);
    this.highlightedSuggestionIndex.set(-1);
  }

  private removeLastTagWhenInputIsEmpty(): void {
    if (this.typedText() !== '' || this.tags().length === 0) {
      return;
    }
    this.tags.update((currentTags) => currentTags.slice(0, -1));
  }
}
