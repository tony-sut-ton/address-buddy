import { Component, inject } from '@angular/core';
import { AddressBookPage } from './address-book/address-book-page/address-book-page';
import { CurrentUserService } from './current-user-service';
import { UserWidget } from './user-widget/user-widget';

@Component({
  selector: 'app-root',
  imports: [AddressBookPage, UserWidget],
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly currentUserService = inject(CurrentUserService);
  protected readonly currentUser = this.currentUserService.currentUser;

  constructor() {
    void this.currentUserService.loadCurrentUser();
  }
}
