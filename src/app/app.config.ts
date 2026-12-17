import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { CurrentUserService, SignInServiceCurrentUserService } from './current-user-service';
import { LocalDeveloperCurrentUserService } from './local-developer-current-user-service';

const currentUserServiceImplementation = isDevMode()
  ? LocalDeveloperCurrentUserService
  : SignInServiceCurrentUserService;

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: CurrentUserService, useClass: currentUserServiceImplementation },
  ],
};
