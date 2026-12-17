import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { AddressRepository } from './address-book/address-repository';
import { FakeAddressRepository } from './address-book/fake-address-repository';
import { createTestAddressEntry } from './address-book/test-address-entries';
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
  let stubCurrentUserService: StubCurrentUserService;
  let fakeAddressRepository: FakeAddressRepository;

  beforeEach(async () => {
    stubCurrentUserService = new StubCurrentUserService();
    fakeAddressRepository = new FakeAddressRepository();
    fakeAddressRepository.storedEntries = [createTestAddressEntry({ lastName: 'Adler' })];
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: CurrentUserService, useValue: stubCurrentUserService },
        { provide: AddressRepository, useValue: fakeAddressRepository },
      ],
    }).compileComponents();
  });

  it('asks for the current user on startup', () => {
    TestBed.createComponent(App);

    expect(stubCurrentUserService.loadCurrentUserCallCount).toBe(1);
  });

  it('shows only the title before the current user has loaded', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const renderedPage = fixture.nativeElement as HTMLElement;
    expect(renderedPage.querySelector('.app-title')?.textContent).toBe('AddressBuddy');
    expect(renderedPage.querySelector('app-address-book-page')).toBeNull();
    expect(renderedPage.querySelector('app-user-widget')).toBeNull();
  });

  it('shows the address book with the user widget in its top bar after the user has loaded', async () => {
    const fixture = TestBed.createComponent(App);
    stubCurrentUserService.finishLoadingUser({
      email: 'ada@example.com',
      name: 'Ada Lovelace',
      pictureUrl: '',
    });
    await fixture.whenStable();

    const renderedPage = fixture.nativeElement as HTMLElement;
    const topBar = renderedPage.querySelector('app-address-book-page .top-bar');
    expect(topBar?.querySelector('app-user-widget')?.textContent).toContain('Ada Lovelace');
    expect(renderedPage.querySelector('app-address-list')?.textContent).toContain('Adler');
  });
});
