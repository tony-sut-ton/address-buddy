import { TestBed } from '@angular/core/testing';
import { Mock, vi } from 'vitest';
import { BrowserNavigator } from '../browser-navigator';
import { FakeBrowserNavigator } from '../fake-browser-navigator';
import { AddressInput } from './address-entry';
import {
  AddressBookNotSignedInError,
  AddressServerUnreachableError,
  InvalidAddressError,
} from './address-repository';
import { HttpAddressRepository } from './http-address-repository';
import { createTestAddressEntry } from './test-address-entries';

describe('HttpAddressRepository', () => {
  const bakerInput: AddressInput = {
    lastName: 'Baker',
    firstNames: 'Dana',
    street: '9 Elm Ave',
    unit: '#3',
    city: 'Austin',
    state: 'TX',
    postalCode: '78701',
    associatedWith: 'Emma',
    type: 'Friend',
    tags: ['Party'],
    needsVerification: true,
  };
  const bakerRequestBody =
    '{"lastName":"Baker","firstNames":"Dana","street":"9 Elm Ave","unit":"#3","city":"Austin",' +
    '"state":"TX","postalCode":"78701","associatedWith":"Emma","type":"Friend","tags":["Party"],' +
    '"needsVerification":true}';
  const bakerRequestBodySha256 = 'a383b3b8dcf65b510d98bd1ab749507e9a41b17a333909d6a2271aa28bdeb8f6';
  const savedBaker = createTestAddressEntry({ id: 'baker-id', ...bakerInput });

  let fakeBrowserNavigator: FakeBrowserNavigator;
  let repository: HttpAddressRepository;

  function stubFetchResponse(response: Response): Mock {
    const fakeFetch = vi.fn().mockResolvedValue(response);
    vi.stubGlobal('fetch', fakeFetch);
    return fakeFetch;
  }

  function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }

  beforeEach(() => {
    fakeBrowserNavigator = new FakeBrowserNavigator();
    TestBed.configureTestingModule({
      providers: [
        HttpAddressRepository,
        { provide: BrowserNavigator, useValue: fakeBrowserNavigator },
      ],
    });
    repository = TestBed.inject(HttpAddressRepository);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads every address with a same-origin GET to the absolute API path', async () => {
    const fakeFetch = stubFetchResponse(jsonResponse({ addresses: [savedBaker] }));

    const loadedAddresses = await repository.loadAllAddresses();

    expect(loadedAddresses).toEqual([savedBaker]);
    expect(fakeFetch).toHaveBeenCalledWith('/addresses/api/addresses', {
      method: 'GET',
      credentials: 'same-origin',
    });
  });

  it('creates an address with a POST carrying JSON and the SHA-256 of the exact body', async () => {
    const fakeFetch = stubFetchResponse(jsonResponse({ address: savedBaker }, 201));

    const createdAddress = await repository.createAddress(bakerInput);

    expect(createdAddress).toEqual(savedBaker);
    expect(fakeFetch).toHaveBeenCalledWith('/addresses/api/addresses', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/json',
        'x-amz-content-sha256': bakerRequestBodySha256,
      },
      body: bakerRequestBody,
    });
  });

  it('updates an address with a PUT to its own path, also carrying the body digest', async () => {
    const fakeFetch = stubFetchResponse(jsonResponse({ address: savedBaker }));

    const updatedAddress = await repository.updateAddress('baker id/1', bakerInput);

    expect(updatedAddress).toEqual(savedBaker);
    expect(fakeFetch).toHaveBeenCalledWith('/addresses/api/addresses/baker%20id%2F1', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/json',
        'x-amz-content-sha256': bakerRequestBodySha256,
      },
      body: bakerRequestBody,
    });
  });

  it('deletes an address with a DELETE to its own path', async () => {
    const fakeFetch = stubFetchResponse(new Response(null, { status: 204 }));

    await repository.deleteAddress('baker-id');

    expect(fakeFetch).toHaveBeenCalledWith('/addresses/api/addresses/baker-id', {
      method: 'DELETE',
      credentials: 'same-origin',
    });
  });

  it('sends the browser to the sign-in page when the API answers 401', async () => {
    stubFetchResponse(new Response('', { status: 401 }));

    await expect(repository.loadAllAddresses()).rejects.toBeInstanceOf(AddressBookNotSignedInError);
    expect(fakeBrowserNavigator.navigatedUrls).toEqual(['https://dedalusweb.com/']);
  });

  it('reports the field details when the API rejects the address with 400', async () => {
    const validationDetails = [{ field: 'postalCode', message: 'ZIP must be 5 digits.' }];
    stubFetchResponse(jsonResponse({ error: 'invalid-address', details: validationDetails }, 400));

    const createAttempt = repository.createAddress(bakerInput);

    await expect(createAttempt).rejects.toBeInstanceOf(InvalidAddressError);
    await expect(createAttempt).rejects.toMatchObject({ details: validationDetails });
    expect(fakeBrowserNavigator.navigatedUrls).toEqual([]);
  });

  it('treats any other failing status as an unreachable server', async () => {
    stubFetchResponse(new Response('Bad gateway', { status: 502 }));

    await expect(repository.updateAddress('baker-id', bakerInput)).rejects.toBeInstanceOf(
      AddressServerUnreachableError,
    );
  });

  it('treats a request that never reaches the server as an unreachable server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(repository.deleteAddress('baker-id')).rejects.toBeInstanceOf(
      AddressServerUnreachableError,
    );
    expect(fakeBrowserNavigator.navigatedUrls).toEqual([]);
  });

  it('treats a response that is not JSON as an unreachable server', async () => {
    stubFetchResponse(new Response('<html>CloudFront error</html>', { status: 200 }));

    await expect(repository.loadAllAddresses()).rejects.toBeInstanceOf(
      AddressServerUnreachableError,
    );
  });
});
