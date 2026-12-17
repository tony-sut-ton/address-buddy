// Run with: npm run test:api

const assert = require("node:assert/strict");
const { test } = require("node:test");

const { createAddressApiRequestHandler } = require("./address-api-request-handler");
const { AddressNotFoundError, AddressStorageError } = require("./address-table-repository");
const { SignInServiceUnavailableError } = require("./signed-in-user-authenticator");

const COLLECTION_PATH = "/addresses/api/addresses";
const EXISTING_ADDRESS_ID = "existing-id";
const EXISTING_ADDRESS = {
  id: EXISTING_ADDRESS_ID,
  lastName: "Adler",
  firstNames: "Ruth",
  street: "12 Oak St",
  unit: "",
  city: "Madison",
  state: "WI",
  postalCode: "53703",
  associatedWith: "Both",
  type: "Family",
  tags: ["Christmas"],
  needsVerification: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const VALID_ADDRESS_INPUT = {
  lastName: " Baker ",
  firstNames: "Dana",
  street: "9 Elm Ave",
  unit: "#3",
  city: "Austin",
  state: "TX",
  postalCode: "78701",
  associatedWith: "Emma",
  type: "Friend",
  tags: ["Party", "party"],
  needsVerification: true,
};

function createHandlerWithFakes({ signedInUser = { email: "tony@example.com" }, authenticationFailure, tableFailure } = {}) {
  const storedAddressesById = new Map([[EXISTING_ADDRESS_ID, EXISTING_ADDRESS]]);
  const recordedTableCalls = [];
  const recordedLogs = [];

  function recordTableCall(name) {
    recordedTableCalls.push(name);
    if (tableFailure) throw tableFailure;
  }

  const addressRepository = {
    async listAddresses() {
      recordTableCall("listAddresses");
      return [...storedAddressesById.values()];
    },
    async findAddress(addressId) {
      recordTableCall("findAddress");
      return storedAddressesById.get(addressId) ?? null;
    },
    async saveAddress(address, { mustAlreadyExist }) {
      recordTableCall("saveAddress");
      if (mustAlreadyExist && !storedAddressesById.has(address.id)) throw new AddressNotFoundError("missing");
      storedAddressesById.set(address.id, address);
    },
    async deleteAddress(addressId) {
      recordTableCall("deleteAddress");
      if (!storedAddressesById.has(addressId)) throw new AddressNotFoundError("missing");
      storedAddressesById.delete(addressId);
    },
  };
  const signedInUserAuthenticator = {
    async authenticateRequest() {
      if (authenticationFailure) throw authenticationFailure;
      return signedInUser;
    },
  };
  const handler = createAddressApiRequestHandler({
    addressRepository,
    signedInUserAuthenticator,
    generateAddressId: () => "generated-id",
    readCurrentTimestamp: () => "2026-12-17T12:00:00.000Z",
    logger: { error: (...logArguments) => recordedLogs.push(logArguments) },
  });
  return { handler, storedAddressesById, recordedTableCalls, recordedLogs };
}

function buildEvent({ method, path, body, isBase64Encoded = false }) {
  return {
    rawPath: path,
    requestContext: { http: { method } },
    cookies: ["dedalusweb_session=abc"],
    headers: {},
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    isBase64Encoded,
  };
}

function assertJsonHeaders(response) {
  assert.equal(response.headers["content-type"], "application/json");
  assert.equal(response.headers["cache-control"], "no-store");
}

test("GET lists every address", async () => {
  const { handler } = createHandlerWithFakes();
  const response = await handler(buildEvent({ method: "GET", path: COLLECTION_PATH }));
  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(response.body), { addresses: [EXISTING_ADDRESS] });
  assertJsonHeaders(response);
});

test("POST creates an address with a new id, timestamps, and cleaned fields", async () => {
  const { handler, storedAddressesById } = createHandlerWithFakes();

  const response = await handler(buildEvent({ method: "POST", path: COLLECTION_PATH, body: VALID_ADDRESS_INPUT }));

  assert.equal(response.statusCode, 201);
  const { address } = JSON.parse(response.body);
  assert.deepEqual(address, {
    id: "generated-id",
    ...VALID_ADDRESS_INPUT,
    lastName: "Baker",
    tags: ["Party"],
    createdAt: "2026-12-17T12:00:00.000Z",
    updatedAt: "2026-12-17T12:00:00.000Z",
  });
  assert.deepEqual(storedAddressesById.get("generated-id"), address);
  assertJsonHeaders(response);
});

test("POST ignores an id or timestamps supplied by the caller", async () => {
  const { handler } = createHandlerWithFakes();
  const body = { ...VALID_ADDRESS_INPUT, id: "forged", createdAt: "1999", updatedAt: "1999" };

  const response = await handler(buildEvent({ method: "POST", path: COLLECTION_PATH, body }));

  const { address } = JSON.parse(response.body);
  assert.equal(address.id, "generated-id");
  assert.equal(address.createdAt, "2026-12-17T12:00:00.000Z");
});

test("POST with invalid input answers 400 listing every problem and stores nothing", async () => {
  const { handler, recordedTableCalls } = createHandlerWithFakes();

  const response = await handler(
    buildEvent({ method: "POST", path: COLLECTION_PATH, body: { lastName: "", state: "ZZ" } }),
  );

  assert.equal(response.statusCode, 400);
  const responseBody = JSON.parse(response.body);
  assert.equal(responseBody.error, "invalid-address");
  const problemFields = responseBody.details.map((problem) => problem.field);
  assert.ok(problemFields.length > 2);
  assert.ok(problemFields.includes("lastName") && problemFields.includes("state"));
  assert.deepEqual(recordedTableCalls, []);
  assertJsonHeaders(response);
});

test("PUT replaces an address, keeping its id and createdAt and setting a new updatedAt", async () => {
  const { handler, storedAddressesById } = createHandlerWithFakes();

  const response = await handler(
    buildEvent({ method: "PUT", path: `${COLLECTION_PATH}/${EXISTING_ADDRESS_ID}`, body: VALID_ADDRESS_INPUT }),
  );

  assert.equal(response.statusCode, 200);
  const { address } = JSON.parse(response.body);
  assert.equal(address.id, EXISTING_ADDRESS_ID);
  assert.equal(address.createdAt, EXISTING_ADDRESS.createdAt);
  assert.equal(address.updatedAt, "2026-12-17T12:00:00.000Z");
  assert.equal(address.lastName, "Baker");
  assert.deepEqual(storedAddressesById.get(EXISTING_ADDRESS_ID), address);
});

test("PUT for an unknown id answers 404", async () => {
  const { handler } = createHandlerWithFakes();
  const response = await handler(
    buildEvent({ method: "PUT", path: `${COLLECTION_PATH}/nope`, body: VALID_ADDRESS_INPUT }),
  );
  assert.equal(response.statusCode, 404);
  assert.deepEqual(JSON.parse(response.body), { error: "not-found" });
});

test("PUT answers 404 when the address disappears between the lookup and the save", async () => {
  const { handler, storedAddressesById } = createHandlerWithFakes();
  const originalGet = storedAddressesById.get.bind(storedAddressesById);
  storedAddressesById.get = (addressId) => {
    const found = originalGet(addressId);
    storedAddressesById.delete(addressId);
    return found;
  };

  const response = await handler(
    buildEvent({ method: "PUT", path: `${COLLECTION_PATH}/${EXISTING_ADDRESS_ID}`, body: VALID_ADDRESS_INPUT }),
  );

  assert.equal(response.statusCode, 404);
});

test("PUT with invalid input answers 400", async () => {
  const { handler } = createHandlerWithFakes();
  const response = await handler(
    buildEvent({ method: "PUT", path: `${COLLECTION_PATH}/${EXISTING_ADDRESS_ID}`, body: { lastName: "Only" } }),
  );
  assert.equal(response.statusCode, 400);
  assert.equal(JSON.parse(response.body).error, "invalid-address");
});

test("DELETE removes an address and answers 204 with an empty body", async () => {
  const { handler, storedAddressesById } = createHandlerWithFakes();

  const response = await handler(buildEvent({ method: "DELETE", path: `${COLLECTION_PATH}/${EXISTING_ADDRESS_ID}` }));

  assert.equal(response.statusCode, 204);
  assert.equal(response.body, "");
  assert.equal(storedAddressesById.size, 0);
  assertJsonHeaders(response);
});

test("DELETE for an unknown id answers 404", async () => {
  const { handler } = createHandlerWithFakes();
  const response = await handler(buildEvent({ method: "DELETE", path: `${COLLECTION_PATH}/nope` }));
  assert.equal(response.statusCode, 404);
  assert.deepEqual(JSON.parse(response.body), { error: "not-found" });
});

test("a request with no valid session answers 401 before touching the table", async () => {
  const { handler, recordedTableCalls } = createHandlerWithFakes({ signedInUser: null });

  const requests = [
    buildEvent({ method: "GET", path: COLLECTION_PATH }),
    buildEvent({ method: "POST", path: COLLECTION_PATH, body: VALID_ADDRESS_INPUT }),
    buildEvent({ method: "PUT", path: `${COLLECTION_PATH}/${EXISTING_ADDRESS_ID}`, body: VALID_ADDRESS_INPUT }),
    buildEvent({ method: "DELETE", path: `${COLLECTION_PATH}/${EXISTING_ADDRESS_ID}` }),
  ];
  for (const request of requests) {
    const response = await handler(request);
    assert.equal(response.statusCode, 401);
    assert.deepEqual(JSON.parse(response.body), { error: "not-signed-in" });
    assertJsonHeaders(response);
  }
  assert.deepEqual(recordedTableCalls, []);
});

test("an unreachable sign-in service answers 503", async () => {
  const { handler, recordedTableCalls } = createHandlerWithFakes({
    authenticationFailure: new SignInServiceUnavailableError("down"),
  });
  const response = await handler(buildEvent({ method: "GET", path: COLLECTION_PATH }));
  assert.equal(response.statusCode, 503);
  assert.deepEqual(JSON.parse(response.body), { error: "service-unavailable" });
  assertJsonHeaders(response);
  assert.deepEqual(recordedTableCalls, []);
});

test("an unavailable address table answers 503", async () => {
  const { handler, recordedLogs } = createHandlerWithFakes({ tableFailure: new AddressStorageError("down") });
  const response = await handler(buildEvent({ method: "GET", path: COLLECTION_PATH }));
  assert.equal(response.statusCode, 503);
  assert.deepEqual(JSON.parse(response.body), { error: "service-unavailable" });
  assert.equal(recordedLogs.length, 1);
});

test("an unexpected failure answers 500", async () => {
  const { handler } = createHandlerWithFakes({ tableFailure: new TypeError("bug") });
  const response = await handler(buildEvent({ method: "GET", path: COLLECTION_PATH }));
  assert.equal(response.statusCode, 500);
  assert.deepEqual(JSON.parse(response.body), { error: "internal-error" });
});

test("a body over 16 KB answers 413", async () => {
  const { handler, recordedTableCalls } = createHandlerWithFakes();
  const oversizedBody = JSON.stringify({ ...VALID_ADDRESS_INPUT, firstNames: "a".repeat(16 * 1024) });
  const response = await handler(buildEvent({ method: "POST", path: COLLECTION_PATH, body: oversizedBody }));
  assert.equal(response.statusCode, 413);
  assertJsonHeaders(response);
  assert.deepEqual(recordedTableCalls, []);
});

test("the 16 KB limit counts bytes, not characters", async () => {
  const { handler } = createHandlerWithFakes();
  const multiByteBody = JSON.stringify({ ...VALID_ADDRESS_INPUT, firstNames: "é".repeat(9 * 1024) });
  const response = await handler(buildEvent({ method: "POST", path: COLLECTION_PATH, body: multiByteBody }));
  assert.equal(response.statusCode, 413);
});

test("a base64 body is decoded", async () => {
  const { handler } = createHandlerWithFakes();
  const base64Body = Buffer.from(JSON.stringify(VALID_ADDRESS_INPUT), "utf8").toString("base64");
  const response = await handler(
    buildEvent({ method: "POST", path: COLLECTION_PATH, body: base64Body, isBase64Encoded: true }),
  );
  assert.equal(response.statusCode, 201);
  assert.equal(JSON.parse(response.body).address.lastName, "Baker");
});

test("a body that is not valid JSON answers 400", async () => {
  const { handler } = createHandlerWithFakes();
  const response = await handler(buildEvent({ method: "POST", path: COLLECTION_PATH, body: "{not json" }));
  assert.equal(response.statusCode, 400);
  assert.equal(JSON.parse(response.body).error, "invalid-address");
});

test("a missing body on a write answers 400", async () => {
  const { handler } = createHandlerWithFakes();
  const response = await handler(buildEvent({ method: "POST", path: COLLECTION_PATH }));
  assert.equal(response.statusCode, 400);
});

test("a method the route does not support answers 405", async () => {
  const { handler } = createHandlerWithFakes();
  const unsupportedRequests = [
    { method: "DELETE", path: COLLECTION_PATH },
    { method: "PUT", path: COLLECTION_PATH },
    { method: "PATCH", path: COLLECTION_PATH },
    { method: "GET", path: `${COLLECTION_PATH}/${EXISTING_ADDRESS_ID}` },
    { method: "POST", path: `${COLLECTION_PATH}/${EXISTING_ADDRESS_ID}` },
  ];
  for (const request of unsupportedRequests) {
    const response = await handler(buildEvent(request));
    assert.equal(response.statusCode, 405, `${request.method} ${request.path}`);
    assertJsonHeaders(response);
  }
});

test("an unknown route answers 404", async () => {
  const { handler } = createHandlerWithFakes();
  for (const path of ["/addresses/api/other", "/addresses/api/addresses/a/b", "/auth/me", "/"]) {
    const response = await handler(buildEvent({ method: "GET", path }));
    assert.equal(response.statusCode, 404, path);
    assert.deepEqual(JSON.parse(response.body), { error: "not-found" });
    assertJsonHeaders(response);
  }
});
