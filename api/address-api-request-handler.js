// Handles the four /addresses/api/addresses requests that CloudFront forwards to
// the address book service:
//
//   GET    /addresses/api/addresses        lists every address
//   POST   /addresses/api/addresses        adds an address
//   PUT    /addresses/api/addresses/{id}   replaces an address
//   DELETE /addresses/api/addresses/{id}   removes an address
//
// Every request is first checked against the sign-in service, so nothing
// touches the address table for someone who is not signed in. Request bodies
// are validated here again, because the browser's checks are not a security
// boundary.

const { validateAddressInput } = require("./address-validation");
const { AddressNotFoundError, AddressStorageError } = require("./address-table-repository");
const { SignInServiceUnavailableError } = require("./signed-in-user-authenticator");

const ADDRESS_COLLECTION_PATH = "/addresses/api/addresses";
const ADDRESS_ITEM_PATH_PATTERN = /^\/addresses\/api\/addresses\/([^/]+)$/;
const MAXIMUM_BODY_SIZE_IN_BYTES = 16 * 1024;

class RequestBodyTooLargeError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "RequestBodyTooLargeError";
  }
}

class MalformedRequestBodyError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "MalformedRequestBodyError";
  }
}

function buildJsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
    body: JSON.stringify(body),
  };
}

function buildEmptyResponse(statusCode) {
  return {
    statusCode,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
    body: "",
  };
}

function readRequestBodyText(event) {
  if (!event.body) {
    return "";
  }
  const bodyText = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  if (Buffer.byteLength(bodyText, "utf8") > MAXIMUM_BODY_SIZE_IN_BYTES) {
    throw new RequestBodyTooLargeError("The request body is larger than 16 KB");
  }
  return bodyText;
}

function parseRequestBodyAsJson(event) {
  const bodyText = readRequestBodyText(event);
  try {
    return JSON.parse(bodyText);
  } catch (cause) {
    throw new MalformedRequestBodyError("The request body is not valid JSON", { cause });
  }
}

function createAddressApiRequestHandler({
  addressRepository,
  signedInUserAuthenticator,
  generateAddressId,
  readCurrentTimestamp,
  logger = console,
}) {
  function buildInvalidAddressResponse(problems) {
    return buildJsonResponse(400, { error: "invalid-address", details: problems });
  }

  async function handleListAddresses() {
    const addresses = await addressRepository.listAddresses();
    return buildJsonResponse(200, { addresses });
  }

  async function handleCreateAddress(event) {
    const validationResult = validateAddressInput(parseRequestBodyAsJson(event));
    if (validationResult.problems) {
      return buildInvalidAddressResponse(validationResult.problems);
    }

    const timestamp = readCurrentTimestamp();
    const newAddress = {
      id: generateAddressId(),
      ...validationResult.address,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await addressRepository.saveAddress(newAddress, { mustAlreadyExist: false });
    return buildJsonResponse(201, { address: newAddress });
  }

  async function handleReplaceAddress(event, addressId) {
    const validationResult = validateAddressInput(parseRequestBodyAsJson(event));
    if (validationResult.problems) {
      return buildInvalidAddressResponse(validationResult.problems);
    }

    const existingAddress = await addressRepository.findAddress(addressId);
    if (!existingAddress) {
      return buildJsonResponse(404, { error: "not-found" });
    }

    const replacementAddress = {
      id: existingAddress.id,
      ...validationResult.address,
      createdAt: existingAddress.createdAt,
      updatedAt: readCurrentTimestamp(),
    };
    await addressRepository.saveAddress(replacementAddress, { mustAlreadyExist: true });
    return buildJsonResponse(200, { address: replacementAddress });
  }

  async function handleDeleteAddress(addressId) {
    await addressRepository.deleteAddress(addressId);
    return buildEmptyResponse(204);
  }

  function describeRequestedRoute(event) {
    const method = event.requestContext?.http?.method;
    const path = event.rawPath;

    if (path === ADDRESS_COLLECTION_PATH) {
      const handlersByMethod = {
        GET: () => handleListAddresses(),
        POST: () => handleCreateAddress(event),
      };
      return { isKnownPath: true, handleRoute: handlersByMethod[method] };
    }

    const itemPathMatch = ADDRESS_ITEM_PATH_PATTERN.exec(path ?? "");
    if (itemPathMatch) {
      const addressId = decodeURIComponent(itemPathMatch[1]);
      const handlersByMethod = {
        PUT: () => handleReplaceAddress(event, addressId),
        DELETE: () => handleDeleteAddress(addressId),
      };
      return { isKnownPath: true, handleRoute: handlersByMethod[method] };
    }

    return { isKnownPath: false };
  }

  return async function handleAddressApiRequest(event) {
    const { isKnownPath, handleRoute } = describeRequestedRoute(event);
    if (!isKnownPath) {
      return buildJsonResponse(404, { error: "not-found" });
    }
    if (!handleRoute) {
      return buildJsonResponse(405, { error: "method-not-allowed" });
    }

    try {
      const signedInUser = await signedInUserAuthenticator.authenticateRequest(event);
      if (!signedInUser) {
        return buildJsonResponse(401, { error: "not-signed-in" });
      }
      return await handleRoute();
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return buildJsonResponse(413, { error: "request-too-large" });
      }
      if (error instanceof MalformedRequestBodyError) {
        return buildInvalidAddressResponse([{ field: "body", message: "must be valid JSON" }]);
      }
      if (error instanceof AddressNotFoundError) {
        return buildJsonResponse(404, { error: "not-found" });
      }
      if (error instanceof SignInServiceUnavailableError || error instanceof AddressStorageError) {
        logger.error("A service the address book depends on is unavailable", { errorName: error.name });
        return buildJsonResponse(503, { error: "service-unavailable" });
      }
      logger.error("Address request failed", { path: event.rawPath, errorName: error.name });
      return buildJsonResponse(500, { error: "internal-error" });
    }
  };
}

module.exports = { createAddressApiRequestHandler };
