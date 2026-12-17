import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { CurrentUser } from './current-user';
import { CurrentUserService } from './current-user-service';

class StubCurrentUserService extends CurrentUserService {
  loadCurrentUserCallCount = 0;

  async loadCurrentUser(): Promise<void> {
    this.loadCurrentUserCallCount++;
  }

  finishLoadingUser(user: CurrentUser): void {
    this.currentUserWritableSignal.set(user);
  }
}

describe('App', () => {
  const greetingText = "hello I'm Address Buddy";
  let stubCurrentUserService: StubCurrentUserService;

  beforeEach(async () => {
    stubCurrentUserService = new StubCurrentUserService();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [{ provide: CurrentUserService, useValue: stubCurrentUserService }],
    }).compileComponents();
  });

  it('asks for the current user on startup', () => {
    TestBed.createComponent(App);

    expect(stubCurrentUserService.loadCurrentUserCallCount).toBe(1);
  });

  it('does not greet the visitor before the current user has loaded', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const renderedPage = fixture.nativeElement as HTMLElement;
    expect(renderedPage.querySelector('h1')).toBeNull();
    expect(renderedPage.querySelector('app-user-widget')).toBeNull();
  });

  it('greets the visitor and shows the user widget after the current user has loaded', async () => {
    const fixture = TestBed.createComponent(App);
    stubCurrentUserService.finishLoadingUser({
      email: 'ada@example.com',
      name: 'Ada Lovelace',
      pictureUrl: '',
    });
    await fixture.whenStable();

    const renderedPage = fixture.nativeElement as HTMLElement;
    expect(renderedPage.querySelector('h1')?.textContent).toBe(greetingText);
    expect(renderedPage.querySelector('app-user-widget')?.textContent).toContain('Ada Lovelace');
  });
});
