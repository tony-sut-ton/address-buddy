import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { AddressRepository } from './address-book/address-repository';
import { HttpAddressRepository } from './address-book/http-address-repository';
import { LocalStorageAddressRepository } from './address-book/local-storage-address-repository';
import { CurrentUserService, SignInServiceCurrentUserService } from './current-user-service';
import { LocalDeveloperCurrentUserService } from './local-developer-current-user-service';

const currentUserServiceImplementation = isDevMode()
  ? LocalDeveloperCurrentUserService
  : SignInServiceCurrentUserService;

const addressRepositoryImplementation = isDevMode()
  ? LocalStorageAddressRepository
  : HttpAddressRepository;

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: CurrentUserService, useClass: currentUserServiceImplementation },
    { provide: AddressRepository, useClass: addressRepositoryImplementation },
  ],
};
