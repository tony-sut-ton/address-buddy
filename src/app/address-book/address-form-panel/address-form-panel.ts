import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  ADDRESS_TYPE_VALUES,
  ASSOCIATED_WITH_VALUES,
  AddressEntry,
  AddressInput,
  US_STATE_CODES,
} from '../address-entry';
import {
  AddressDraft,
  AddressDraftField,
  AddressFieldErrors,
  addressInputFromValidDraft,
  createAddressDraft,
  validateAddressDraft,
} from '../address-draft';
import { formatDisplayName } from '../address-formatting';
import { TagInput } from '../tag-input/tag-input';

type AddressDraftTextField = {
  [Field in AddressDraftField]: AddressDraft[Field] extends string ? Field : never;
}[AddressDraftField];

/** The form a press on an address (or on Add New) opens, including the delete confirmation. */
@Component({
  selector: 'app-address-form-panel',
  imports: [TagInput],
  styleUrl: './address-form-panel.css',
  templateUrl: './address-form-panel.html',
  host: { '(document:keydown.escape)': 'requestClose()' },
})
export class AddressFormPanel {
  private readonly injector = inject(Injector);
  private readonly formElement = viewChild.required<ElementRef<HTMLFormElement>>('addressForm');
  private readonly deleteButton = viewChild<ElementRef<HTMLButtonElement>>('deleteButton');
  private readonly keepItButton = viewChild<ElementRef<HTMLButtonElement>>('keepItButton');

  readonly entryBeingEdited = input<AddressEntry | null>(null);
  readonly knownTags = input.required<readonly string[]>();
  readonly serverFieldErrors = input<AddressFieldErrors>({});
  readonly serverMessagesForUnknownFields = input<readonly string[]>([]);
  readonly isServerUnreachable = input(false);
  readonly isSaving = input(false);

  readonly saveRequested = output<AddressInput>();
  readonly deleteRequested = output<void>();
  readonly retryRequested = output<void>();
  readonly closeRequested = output<void>();

  protected readonly associatedWithValues = ASSOCIATED_WITH_VALUES;
  protected readonly addressTypeValues = ADDRESS_TYPE_VALUES;
  protected readonly draft = linkedSignal(() => createAddressDraft(this.entryBeingEdited()));
  protected readonly clientFieldErrors = signal<AddressFieldErrors>({});
  protected readonly isConfirmingDelete = signal(false);

  protected readonly panelTitle = computed(() =>
    this.entryBeingEdited() === null ? 'Add address' : 'Edit address',
  );
  protected readonly deleteConfirmationQuestion = computed(() => {
    const entry = this.entryBeingEdited();
    return entry === null ? '' : `Delete ${formatDisplayName(entry)}? This can’t be undone.`;
  });
  protected readonly stateCodeOptions = computed(() => {
    const currentStateCode = this.draft().state;
    const isUnlistedStateCode =
      currentStateCode !== '' && !(US_STATE_CODES as readonly string[]).includes(currentStateCode);
    return isUnlistedStateCode ? [currentStateCode, ...US_STATE_CODES] : [...US_STATE_CODES];
  });
  protected readonly displayedFieldErrors = computed<AddressFieldErrors>(() => ({
    ...this.serverFieldErrors(),
    ...this.clientFieldErrors(),
  }));

  constructor() {
    afterNextRender(() => {
      this.focusFirstField();
    });
  }

  protected updateTextField(field: AddressDraftTextField, inputEvent: Event): void {
    const enteredValue = (inputEvent.target as HTMLInputElement | HTMLSelectElement).value;
    this.draft.update((currentDraft) => ({ ...currentDraft, [field]: enteredValue }));
  }

  protected updateTags(chosenTags: string[]): void {
    this.draft.update((currentDraft) => ({ ...currentDraft, tags: chosenTags }));
  }

  protected updateNeedsVerification(changeEvent: Event): void {
    const isChecked = (changeEvent.target as HTMLInputElement).checked;
    this.draft.update((currentDraft) => ({ ...currentDraft, needsVerification: isChecked }));
  }

  protected submitWhenValid(submitEvent: Event): void {
    submitEvent.preventDefault();
    const fieldErrors = validateAddressDraft(this.draft());
    this.clientFieldErrors.set(fieldErrors);
    const invalidFields = Object.keys(fieldErrors);
    if (invalidFields.length > 0) {
      afterNextRender(() => this.focusFirstInvalidField(), { injector: this.injector });
      return;
    }
    this.saveRequested.emit(addressInputFromValidDraft(this.draft()));
  }

  protected askToConfirmDelete(): void {
    this.isConfirmingDelete.set(true);
    afterNextRender(() => this.keepItButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected cancelDelete(): void {
    this.isConfirmingDelete.set(false);
    afterNextRender(() => this.deleteButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected confirmDelete(): void {
    this.deleteRequested.emit();
  }

  protected requestRetry(): void {
    this.retryRequested.emit();
  }

  protected requestClose(): void {
    this.closeRequested.emit();
  }

  protected errorMessageId(field: AddressDraftField): string {
    return `address-form-${field}-error`;
  }

  private focusFirstField(): void {
    const firstField = this.formElement().nativeElement.querySelector<HTMLElement>('input');
    firstField?.focus();
  }

  private focusFirstInvalidField(): void {
    const firstInvalidField =
      this.formElement().nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]');
    firstInvalidField?.focus();
  }
}
