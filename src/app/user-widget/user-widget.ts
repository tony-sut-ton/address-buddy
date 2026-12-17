import { Component, computed, inject, input, signal } from '@angular/core';
import { BrowserNavigator } from '../browser-navigator';
import { CurrentUser } from '../current-user';

@Component({
  selector: 'app-user-widget',
  styleUrl: './user-widget.css',
  templateUrl: './user-widget.html',
  host: { '(keydown.escape)': 'closeMenu()' },
})
export class UserWidget {
  private readonly browserNavigator = inject(BrowserNavigator);

  readonly user = input.required<CurrentUser>();
  protected readonly isMenuOpen = signal(false);
  protected readonly firstInitial = computed(() => {
    const displayName = this.user().name || this.user().email;
    return displayName.charAt(0).toUpperCase();
  });

  protected toggleMenu(): void {
    this.isMenuOpen.update((isOpen) => !isOpen);
  }

  protected closeMenu(): void {
    this.isMenuOpen.set(false);
  }

  protected logOut(): void {
    this.browserNavigator.navigateTo('/auth/logout');
  }
}
