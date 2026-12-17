import { BrowserNavigator } from './browser-navigator';

export class FakeBrowserNavigator extends BrowserNavigator {
  readonly navigatedUrls: string[] = [];

  override navigateTo(url: string): void {
    this.navigatedUrls.push(url);
  }
}
