import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';

let nextTagPilePopoverNumber = 1;

/** One tag chip with shadow chips behind it; pressing the pile shows every tag in a popover. */
@Component({
  selector: 'app-tag-pile',
  styleUrl: './tag-pile.css',
  templateUrl: './tag-pile.html',
  host: {
    '(document:click)': 'closePopoverWhenClickLandsOutside($event)',
    '(keydown.escape)': 'closePopoverAndRefocusPile($event)',
  },
})
export class TagPile {
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly pileButton = viewChild<ElementRef<HTMLButtonElement>>('pileButton');

  readonly tags = input.required<readonly string[]>();
  readonly ownerName = input.required<string>();

  protected readonly popoverId = `tag-pile-popover-${nextTagPilePopoverNumber++}`;
  protected readonly isPopoverOpen = signal(false);
  protected readonly faceTag = computed(() => this.tags()[0]);
  protected readonly hiddenTagCount = computed(() => this.tags().length - 1);
  protected readonly shadowChipCount = computed(() => Math.min(this.hiddenTagCount(), 2));
  protected readonly pileLabel = computed(() => {
    const tagCount = this.tags().length;
    const tagWord = tagCount === 1 ? 'tag' : 'tags';
    return `${tagCount} ${tagWord} for ${this.ownerName()}: show all`;
  });

  protected togglePopover(): void {
    this.isPopoverOpen.update((isOpen) => !isOpen);
  }

  protected closePopoverWhenClickLandsOutside(clickEvent: MouseEvent): void {
    const clickTarget = clickEvent.target as Node | null;
    const clickLandedInsidePile = this.hostElement.nativeElement.contains(clickTarget);
    if (!clickLandedInsidePile) {
      this.isPopoverOpen.set(false);
    }
  }

  protected closePopoverAndRefocusPile(escapeEvent: Event): void {
    if (!this.isPopoverOpen()) {
      return;
    }
    escapeEvent.stopPropagation();
    this.isPopoverOpen.set(false);
    this.pileButton()?.nativeElement.focus();
  }
}
