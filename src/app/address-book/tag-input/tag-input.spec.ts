import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TagInput } from './tag-input';

describe('TagInput', () => {
  const knownTags = ['Bar Mitzvah', 'Christmas', 'Christmas Eve', 'Party'];
  let fixture: ComponentFixture<TagInput>;
  let renderedField: HTMLElement;
  let textInput: HTMLInputElement;

  async function renderField(chosenTags: string[]): Promise<void> {
    fixture.componentRef.setInput('tags', chosenTags);
    fixture.componentRef.setInput('knownTags', knownTags);
    fixture.componentRef.setInput('inputId', 'tags-field');
    await fixture.whenStable();
    textInput = renderedField.querySelector<HTMLInputElement>('input')!;
  }

  async function typeText(text: string): Promise<void> {
    textInput.value = text;
    textInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function pressKey(key: string): Promise<KeyboardEvent> {
    const keyboardEvent = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    textInput.dispatchEvent(keyboardEvent);
    await fixture.whenStable();
    return keyboardEvent;
  }

  function chosenTags(): string[] {
    return fixture.componentInstance.tags();
  }

  function visibleSuggestionTexts(): string[] {
    const suggestionList = renderedField.querySelector<HTMLElement>('[role="listbox"]')!;
    if (suggestionList.hidden) {
      return [];
    }
    return Array.from(suggestionList.querySelectorAll('[role="option"]')).map(
      (option) => option.textContent?.trim() ?? '',
    );
  }

  function highlightedSuggestionText(): string | undefined {
    const highlightedId = textInput.getAttribute('aria-activedescendant');
    return highlightedId ? document.getElementById(highlightedId)?.textContent?.trim() : undefined;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TagInput] }).compileComponents();
    fixture = TestBed.createComponent(TagInput);
    renderedField = fixture.nativeElement as HTMLElement;
  });

  it('is a combobox that controls a listbox of suggestions', async () => {
    await renderField([]);

    const suggestionList = renderedField.querySelector('[role="listbox"]')!;
    expect(textInput.getAttribute('role')).toBe('combobox');
    expect(textInput.id).toBe('tags-field');
    expect(textInput.getAttribute('aria-controls')).toBe(suggestionList.id);
    expect(textInput.getAttribute('aria-expanded')).toBe('false');
  });

  it('suggests matching known tags as the visitor types, ignoring letter case', async () => {
    await renderField([]);

    await typeText('CH');

    expect(visibleSuggestionTexts()).toEqual(['Christmas', 'Christmas Eve']);
    expect(textInput.getAttribute('aria-expanded')).toBe('true');
  });

  it('leaves tags the address already has out of the suggestions', async () => {
    await renderField(['Christmas']);

    await typeText('chr');

    expect(visibleSuggestionTexts()).toEqual(['Christmas Eve']);
  });

  it('moves the highlight with the arrow keys, wrapping at either end', async () => {
    await renderField([]);
    await typeText('ch');

    await pressKey('ArrowDown');
    expect(highlightedSuggestionText()).toBe('Christmas');
    await pressKey('ArrowDown');
    expect(highlightedSuggestionText()).toBe('Christmas Eve');
    await pressKey('ArrowDown');
    expect(highlightedSuggestionText()).toBe('Christmas');
    await pressKey('ArrowUp');
    expect(highlightedSuggestionText()).toBe('Christmas Eve');
    expect(renderedField.querySelector('[aria-selected="true"]')?.textContent?.trim()).toBe(
      'Christmas Eve',
    );
  });

  it('opens every suggestion with ArrowDown on an empty field', async () => {
    await renderField(['Party']);

    await pressKey('ArrowDown');

    expect(visibleSuggestionTexts()).toEqual(['Bar Mitzvah', 'Christmas', 'Christmas Eve']);
  });

  it('adds the highlighted suggestion on Enter without submitting the form', async () => {
    await renderField(['Party']);
    await typeText('ch');
    await pressKey('ArrowDown');
    await pressKey('ArrowDown');

    const enterEvent = await pressKey('Enter');

    expect(enterEvent.defaultPrevented).toBe(true);
    expect(chosenTags()).toEqual(['Party', 'Christmas Eve']);
    expect(textInput.value).toBe('');
    expect(textInput.getAttribute('aria-expanded')).toBe('false');
  });

  it('adds typed text on Enter, reusing the spelling of an existing tag', async () => {
    await renderField([]);
    await typeText('christmas');

    await pressKey('Enter');

    expect(chosenTags()).toEqual(['Christmas']);
  });

  it('creates a new tag from typed text that matches nothing', async () => {
    await renderField([]);
    await typeText('Graduation');

    await pressKey('Enter');

    expect(chosenTags()).toEqual(['Graduation']);
  });

  it('creates a tag when a comma is typed', async () => {
    await renderField([]);
    await typeText('Baby shower');

    const commaEvent = await pressKey(',');

    expect(commaEvent.defaultPrevented).toBe(true);
    expect(chosenTags()).toEqual(['Baby shower']);
  });

  it('lets Enter on an empty field submit the form', async () => {
    await renderField([]);

    const enterEvent = await pressKey('Enter');

    expect(enterEvent.defaultPrevented).toBe(false);
  });

  it('closes the list on Escape and keeps that Escape from closing the form', async () => {
    await renderField([]);
    await typeText('ch');
    let escapeReachedTheForm = false;
    renderedField.addEventListener('keydown', () => (escapeReachedTheForm = true));

    await pressKey('Escape');

    expect(visibleSuggestionTexts()).toEqual([]);
    expect(escapeReachedTheForm).toBe(false);
  });

  it('lets Escape through to the form when the list is already closed', async () => {
    await renderField([]);
    let escapeReachedTheForm = false;
    renderedField.addEventListener('keydown', () => (escapeReachedTheForm = true));

    await pressKey('Escape');

    expect(escapeReachedTheForm).toBe(true);
  });

  it('removes the last tag on Backspace in an empty field, but not while text is typed', async () => {
    await renderField(['Party', 'Christmas']);

    await typeText('x');
    await pressKey('Backspace');
    expect(chosenTags()).toEqual(['Party', 'Christmas']);

    await typeText('');
    await pressKey('Backspace');
    expect(chosenTags()).toEqual(['Party']);
  });

  it('adds a suggestion that is clicked', async () => {
    await renderField([]);
    await typeText('bar');

    renderedField.querySelector<HTMLElement>('[role="option"]')!.click();
    await fixture.whenStable();

    expect(chosenTags()).toEqual(['Bar Mitzvah']);
  });

  it('removes a tag with its remove button', async () => {
    await renderField(['Party', 'Christmas']);

    renderedField.querySelector<HTMLButtonElement>('[aria-label="Remove tag Party"]')!.click();
    await fixture.whenStable();

    expect(chosenTags()).toEqual(['Christmas']);
  });

  it('keeps typed text as a tag when the visitor leaves the field', async () => {
    await renderField([]);
    await typeText('Neighbors');

    textInput.dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(chosenTags()).toEqual(['Neighbors']);
  });
});
