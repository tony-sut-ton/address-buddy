import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class BrowserNavigator {
  navigateTo(url: string): void {
    window.location.assign(url);
  }
}
