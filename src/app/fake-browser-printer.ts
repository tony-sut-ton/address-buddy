import { BrowserPrinter } from './browser-printer';

export class FakeBrowserPrinter extends BrowserPrinter {
  printDialogOpenCount = 0;

  override openPrintDialog(): void {
    this.printDialogOpenCount++;
  }
}
