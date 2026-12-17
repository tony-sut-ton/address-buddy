// Answers one question: who is making this request? Rather than re-implement
// the session cookie rules, it asks the existing sign-in service by sending it
// the same request the app makes to /auth/me, carrying the caller's cookies.
//
// `invokeFunction(functionName, payloadObject)` performs the Lambda call and
// returns the parsed Function URL response object. It is passed in so tests can
// supply a fake sign-in service (see lambda-entrypoint.js for the real one).

const ADDRESS_BOOK_APP_NAME = "addresses";

class SignInServiceUnavailableError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "SignInServiceUnavailableError";
  }
}

function createSignedInUserAuthenticator({ signInServiceFunctionName, invokeFunction }) {
  async function authenticateRequest(event) {
    const currentUserRequest = {
      version: "2.0",
      rawPath: "/auth/me",
      requestContext: { http: { method: "GET" } },
      cookies: event.cookies ?? [],
    };

    let signInServiceResponse;
    try {
      signInServiceResponse = await invokeFunction(signInServiceFunctionName, currentUserRequest);
    } catch (cause) {
      throw new SignInServiceUnavailableError("Could not invoke the sign-in service", { cause });
    }

    if (signInServiceResponse?.statusCode === 401) {
      return null;
    }
    if (signInServiceResponse?.statusCode !== 200) {
      throw new SignInServiceUnavailableError(
        `The sign-in service answered with status ${signInServiceResponse?.statusCode}`,
      );
    }

    let signedInUser;
    try {
      signedInUser = JSON.parse(signInServiceResponse.body);
    } catch (cause) {
      throw new SignInServiceUnavailableError("The sign-in service sent a response that is not JSON", { cause });
    }
    if (typeof signedInUser?.email !== "string" || signedInUser.email === "") {
      throw new SignInServiceUnavailableError("The sign-in service response had no email address");
    }
    const mayOpenAddressBook =
      Array.isArray(signedInUser.apps) && signedInUser.apps.includes(ADDRESS_BOOK_APP_NAME);
    if (!mayOpenAddressBook) {
      return null;
    }
    return { email: signedInUser.email };
  }

  return { authenticateRequest };
}

module.exports = { createSignedInUserAuthenticator, SignInServiceUnavailableError };
