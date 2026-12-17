import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { BrowserNavigator } from './browser-navigator';
import { CurrentUser } from './current-user';
import { SignInServiceCurrentUserService } from './current-user-service';
import { FakeBrowserNavigator } from './fake-browser-navigator';

describe('SignInServiceCurrentUserService', () => {
  const signedInUser: CurrentUser = {
    email: 'ada@example.com',
    name: 'Ada Lovelace',
    pictureUrl: 'https://example.com/ada.png',
  };
  let fakeBrowserNavigator: FakeBrowserNavigator;
  let service: SignInServiceCurrentUserService;

  beforeEach(() => {
    fakeBrowserNavigator = new FakeBrowserNavigator();
    TestBed.configureTestingModule({
      providers: [
        SignInServiceCurrentUserService,
        { provide: BrowserNavigator, useValue: fakeBrowserNavigator },
      ],
    });
    service = TestBed.inject(SignInServiceCurrentUserService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sets the current user when /auth/me responds with 200', async () => {
    const fakeFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(signedInUser)));
    vi.stubGlobal('fetch', fakeFetch);

    await service.loadCurrentUser();

    expect(service.currentUser()).toEqual(signedInUser);
    expect(fakeFetch).toHaveBeenCalledWith('/auth/me', { credentials: 'same-origin' });
    expect(fakeBrowserNavigator.navigatedUrls).toEqual([]);
  });

  it('navigates to the sign-in page when /auth/me responds with 401', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 401 })));

    await service.loadCurrentUser();

    expect(service.currentUser()).toBeNull();
    expect(fakeBrowserNavigator.navigatedUrls).toEqual(['https://dedalusweb.com/']);
  });

  it('navigates to the sign-in page when the request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await service.loadCurrentUser();

    expect(service.currentUser()).toBeNull();
    expect(fakeBrowserNavigator.navigatedUrls).toEqual(['https://dedalusweb.com/']);
  });
});
