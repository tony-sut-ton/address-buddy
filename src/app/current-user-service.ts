import { Injectable, inject, signal } from '@angular/core';
import { BrowserNavigator } from './browser-navigator';
import { CurrentUser } from './current-user';

export const SIGN_IN_PAGE_URL = 'https://dedalusweb.com/';

export class CurrentUserNotConfirmedError extends Error {
  constructor(reason: string) {
    super(`Could not confirm the signed-in user: ${reason}`);
    this.name = 'CurrentUserNotConfirmedError';
  }
}

export abstract class CurrentUserService {
  protected readonly currentUserWritableSignal = signal<CurrentUser | null>(null);
  readonly currentUser = this.currentUserWritableSignal.asReadonly();

  abstract loadCurrentUser(): Promise<void>;
}

@Injectable()
export class SignInServiceCurrentUserService extends CurrentUserService {
  private readonly browserNavigator = inject(BrowserNavigator);

  async loadCurrentUser(): Promise<void> {
    try {
      const currentUser = await this.requestCurrentUserFromSignInService();
      this.currentUserWritableSignal.set(currentUser);
    } catch {
      this.browserNavigator.navigateTo(SIGN_IN_PAGE_URL);
    }
  }

  private async requestCurrentUserFromSignInService(): Promise<CurrentUser> {
    const response = await fetch('/auth/me', { credentials: 'same-origin' });
    if (!response.ok) {
      throw new CurrentUserNotConfirmedError(`/auth/me responded with status ${response.status}`);
    }
    return (await response.json()) as CurrentUser;
  }
}
