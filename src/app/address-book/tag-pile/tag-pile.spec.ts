import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TagPile } from './tag-pile';

describe('TagPile', () => {
  let fixture: ComponentFixture<TagPile>;
  let renderedPile: HTMLElement;

  async function renderPile(tags: string[]): Promise<void> {
    fixture.componentRef.setInput('tags', tags);
    fixture.componentRef.setInput('ownerName', 'Cohen');
    await fixture.whenStable();
  }

  function pileButton(): HTMLButtonElement {
    return renderedPile.querySelector<HTMLButtonElement>('.pile')!;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TagPile] }).compileComponents();
    fixture = TestBed.createComponent(TagPile);
    renderedPile = fixture.nativeElement as HTMLElement;
    document.body.appendChild(renderedPile);
  });

  afterEach(() => {
    renderedPile.remove();
  });

  it('shows the first tag with a count of the others and stacked shadow chips', async () => {
    await renderPile(['Christmas', 'Bar Mitzvah', 'Party']);

    expect(pileButton().querySelector('.face-tag')?.textContent).toBe('Christmas');
    expect(pileButton().querySelector('.hidden-tag-count')?.textContent).toBe('+2');
    expect(pileButton().classList).toContain('with-two-shadows');
    expect(pileButton().getAttribute('aria-label')).toBe('3 tags for Cohen: show all');
  });

  it('shows a single tag without a count or shadows', async () => {
    await renderPile(['Party']);

    expect(pileButton().querySelector('.hidden-tag-count')).toBeNull();
    expect(pileButton().classList).not.toContain('with-one-shadow');
  });

  it('renders nothing when there are no tags', async () => {
    await renderPile([]);

    expect(renderedPile.querySelector('button')).toBeNull();
  });

  it('opens a popover listing every tag when pressed, and closes it when pressed again', async () => {
    await renderPile(['Christmas', 'Bar Mitzvah', 'Party']);

    pileButton().click();
    await fixture.whenStable();

    const popover = renderedPile.querySelector('[role="dialog"]')!;
    expect(popover.querySelector('h3')?.textContent).toBe('Tags for Cohen');
    expect(Array.from(popover.querySelectorAll('.tag')).map((tag) => tag.textContent)).toEqual([
      'Christmas',
      'Bar Mitzvah',
      'Party',
    ]);
    expect(pileButton().getAttribute('aria-expanded')).toBe('true');

    pileButton().click();
    await fixture.whenStable();

    expect(renderedPile.querySelector('[role="dialog"]')).toBeNull();
  });

  it('closes the popover on Escape and returns focus to the pile', async () => {
    await renderPile(['Christmas', 'Party']);
    pileButton().click();
    await fixture.whenStable();

    renderedPile
      .querySelector('[role="dialog"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();

    expect(renderedPile.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(pileButton());
  });

  it('closes the popover when a click lands outside it', async () => {
    await renderPile(['Christmas', 'Party']);
    pileButton().click();
    await fixture.whenStable();

    document.body.click();
    await fixture.whenStable();

    expect(renderedPile.querySelector('[role="dialog"]')).toBeNull();
  });
});
