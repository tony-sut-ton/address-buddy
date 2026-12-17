import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class BrowserPrinter {
  openPrintDialog(): void {
    window.print();
  }
}
