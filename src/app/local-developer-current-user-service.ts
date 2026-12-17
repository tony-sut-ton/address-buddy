import { Injectable } from '@angular/core';
import { CurrentUserService } from './current-user-service';

@Injectable()
export class LocalDeveloperCurrentUserService extends CurrentUserService {
  async loadCurrentUser(): Promise<void> {
    this.currentUserWritableSignal.set({
      email: 'local.developer@example.com',
      name: 'Local Developer',
      pictureUrl: '',
    });
  }
}
