import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrowserNavigator } from '../browser-navigator';
import { CurrentUser } from '../current-user';
import { FakeBrowserNavigator } from '../fake-browser-navigator';
import { UserWidget } from './user-widget';

describe('UserWidget', () => {
  const userWithoutPicture: CurrentUser = {
    email: 'ada@example.com',
    name: 'Ada Lovelace',
    pictureUrl: '',
  };
  let fakeBrowserNavigator: FakeBrowserNavigator;
  let fixture: ComponentFixture<UserWidget>;
  let renderedWidget: HTMLElement;

  async function renderWidgetFor(user: CurrentUser): Promise<void> {
    fixture.componentRef.setInput('user', user);
    await fixture.whenStable();
    renderedWidget = fixture.nativeElement as HTMLElement;
  }

  async function clickToggleButton(): Promise<void> {
    renderedWidget.querySelector<HTMLButtonElement>('.widget-toggle')!.click();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    fakeBrowserNavigator = new FakeBrowserNavigator();
    await TestBed.configureTestingModule({
      imports: [UserWidget],
      providers: [{ provide: BrowserNavigator, useValue: fakeBrowserNavigator }],
    }).compileComponents();
    fixture = TestBed.createComponent(UserWidget);
  });

  it('renders the user name', async () => {
    await renderWidgetFor(userWithoutPicture);

    expect(renderedWidget.textContent).toContain('Ada Lovelace');
  });

  it('shows the first initial when there is no picture', async () => {
    await renderWidgetFor(userWithoutPicture);

    expect(renderedWidget.querySelector('img')).toBeNull();
    expect(renderedWidget.querySelector('.avatar-initial')?.textContent?.trim()).toBe('A');
  });

  it('shows the picture without a referrer when there is one', async () => {
    await renderWidgetFor({ ...userWithoutPicture, pictureUrl: 'https://example.com/ada.png' });

    const avatarImage = renderedWidget.querySelector('img')!;
    expect(avatarImage.getAttribute('src')).toBe('https://example.com/ada.png');
    expect(avatarImage.getAttribute('referrerpolicy')).toBe('no-referrer');
  });

  it('shows the email and a Log out button after toggling the menu', async () => {
    await renderWidgetFor(userWithoutPicture);
    expect(renderedWidget.querySelector('.menu')).toBeNull();

    await clickToggleButton();

    expect(renderedWidget.querySelector('.menu')?.textContent).toContain('ada@example.com');
    expect(renderedWidget.querySelector('.log-out-button')?.textContent).toContain('Log out');
    expect(renderedWidget.querySelector('.widget-toggle')?.getAttribute('aria-expanded')).toBe(
      'true',
    );
  });

  it('navigates to /auth/logout when Log out is clicked', async () => {
    await renderWidgetFor(userWithoutPicture);
    await clickToggleButton();

    renderedWidget.querySelector<HTMLButtonElement>('.log-out-button')!.click();

    expect(fakeBrowserNavigator.navigatedUrls).toEqual(['/auth/logout']);
  });

  it('closes the menu when Escape is pressed', async () => {
    await renderWidgetFor(userWithoutPicture);
    await clickToggleButton();

    renderedWidget
      .querySelector('.widget-toggle')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();

    expect(renderedWidget.querySelector('.menu')).toBeNull();
  });
});
