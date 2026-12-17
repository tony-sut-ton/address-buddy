import { Injectable, inject } from '@angular/core';
import { BrowserNavigator } from '../browser-navigator';
import { SIGN_IN_PAGE_URL } from '../current-user-service';
import { AddressEntry, AddressInput } from './address-entry';
import {
  AddressBookNotSignedInError,
  AddressRepository,
  AddressServerUnreachableError,
  InvalidAddressDetail,
  InvalidAddressError,
} from './address-repository';

/** Absolute, because the app's base href is /addresses/ and the API is not under it. */
export const ADDRESSES_API_URL = '/addresses/api/addresses';

interface AddressListResponseBody {
  addresses: AddressEntry[];
}

interface SingleAddressResponseBody {
  address: AddressEntry;
}

interface InvalidAddressResponseBody {
  error?: string;
  details?: InvalidAddressDetail[];
}

@Injectable()
export class HttpAddressRepository extends AddressRepository {
  private readonly browserNavigator = inject(BrowserNavigator);

  async loadAllAddresses(): Promise<AddressEntry[]> {
    const response = await this.sendAddressRequest(ADDRESSES_API_URL, { method: 'GET' });
    const responseBody = (await this.readJsonBody(response)) as AddressListResponseBody;
    return responseBody.addresses;
  }

  async createAddress(input: AddressInput): Promise<AddressEntry> {
    const response = await this.sendAddressRequestWithBody(ADDRESSES_API_URL, 'POST', input);
    const responseBody = (await this.readJsonBody(response)) as SingleAddressResponseBody;
    return responseBody.address;
  }

  async updateAddress(id: string, input: AddressInput): Promise<AddressEntry> {
    const addressUrl = `${ADDRESSES_API_URL}/${encodeURIComponent(id)}`;
    const response = await this.sendAddressRequestWithBody(addressUrl, 'PUT', input);
    const responseBody = (await this.readJsonBody(response)) as SingleAddressResponseBody;
    return responseBody.address;
  }

  async deleteAddress(id: string): Promise<void> {
    const addressUrl = `${ADDRESSES_API_URL}/${encodeURIComponent(id)}`;
    await this.sendAddressRequest(addressUrl, { method: 'DELETE' });
  }

  /**
   * CloudFront signs requests to the API function with an origin access control, and for
   * a request with a body it only does so when the browser supplies the body's SHA-256.
   */
  private async sendAddressRequestWithBody(
    url: string,
    method: 'POST' | 'PUT',
    input: AddressInput,
  ): Promise<Response> {
    const requestBodyText = JSON.stringify(input);
    const requestBodyDigest = await computeSha256HexDigest(requestBodyText);
    return this.sendAddressRequest(url, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-amz-content-sha256': requestBodyDigest,
      },
      body: requestBodyText,
    });
  }

  private async sendAddressRequest(url: string, requestOptions: RequestInit): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(url, { ...requestOptions, credentials: 'same-origin' });
    } catch (networkError) {
      throw new AddressServerUnreachableError(`${requestOptions.method} ${url} could not be sent`, {
        cause: networkError,
      });
    }

    if (response.status === 401) {
      this.browserNavigator.navigateTo(SIGN_IN_PAGE_URL);
      throw new AddressBookNotSignedInError();
    }
    if (response.status === 400) {
      const responseBody = (await this.readJsonBody(response)) as InvalidAddressResponseBody;
      if (responseBody.error === 'invalid-address' && Array.isArray(responseBody.details)) {
        throw new InvalidAddressError(responseBody.details);
      }
    }
    if (!response.ok) {
      throw new AddressServerUnreachableError(
        `${requestOptions.method} ${url} responded with status ${response.status}`,
      );
    }
    return response;
  }

  private async readJsonBody(response: Response): Promise<unknown> {
    try {
      return await response.json();
    } catch (parseError) {
      throw new AddressServerUnreachableError('the response was not valid JSON', {
        cause: parseError,
      });
    }
  }
}

async function computeSha256HexDigest(text: string): Promise<string> {
  const textBytes = new TextEncoder().encode(text);
  const digestBuffer = await crypto.subtle.digest('SHA-256', textBytes);
  const digestBytes = Array.from(new Uint8Array(digestBuffer));
  const digestHexPairs = digestBytes.map((byte) => byte.toString(16).padStart(2, '0'));
  return digestHexPairs.join('');
}
