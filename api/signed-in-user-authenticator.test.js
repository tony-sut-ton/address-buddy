// Run with: npm run test:api

const assert = require("node:assert/strict");
const { test } = require("node:test");

const { createSignedInUserAuthenticator, SignInServiceUnavailableError } = require("./signed-in-user-authenticator");

function createAuthenticatorAnswering(invokeFunction) {
  return createSignedInUserAuthenticator({ signInServiceFunctionName: "sign-in-service", invokeFunction });
}

test("a 200 response means signed in as the returned email", async () => {
  const authenticator = createAuthenticatorAnswering(async () => ({
    statusCode: 200,
    body: JSON.stringify({
      email: "tony@example.com",
      name: "Tony",
      pictureUrl: "",
      apps: ["addresses", "the-stable"],
    }),
  }));
  assert.deepEqual(await authenticator.authenticateRequest({ cookies: ["a=b"] }), { email: "tony@example.com" });
});

test("a person whose apps do not include addresses is treated as not signed in", async () => {
  const authenticator = createAuthenticatorAnswering(async () => ({
    statusCode: 200,
    body: JSON.stringify({ email: "stable-only@example.com", apps: ["the-stable"] }),
  }));
  assert.equal(await authenticator.authenticateRequest({}), null);
});

test("a response with no apps list is treated as not signed in", async () => {
  for (const appsValue of [undefined, null, "addresses", { addresses: true }]) {
    const authenticator = createAuthenticatorAnswering(async () => ({
      statusCode: 200,
      body: JSON.stringify({ email: "tony@example.com", apps: appsValue }),
    }));
    assert.equal(await authenticator.authenticateRequest({}), null);
  }
});

test("a 401 response means not signed in", async () => {
  const authenticator = createAuthenticatorAnswering(async () => ({
    statusCode: 401,
    body: JSON.stringify({ error: "not-signed-in" }),
  }));
  assert.equal(await authenticator.authenticateRequest({ cookies: [] }), null);
});

test("it asks the sign-in service who the current user is, passing along the cookies", async () => {
  const recordedInvocations = [];
  const authenticator = createAuthenticatorAnswering(async (functionName, payloadObject) => {
    recordedInvocations.push({ functionName, payloadObject });
    return { statusCode: 401, body: "{}" };
  });

  await authenticator.authenticateRequest({ cookies: ["dedalusweb_session=abc"], headers: { cookie: "ignored" } });

  assert.deepEqual(recordedInvocations, [
    {
      functionName: "sign-in-service",
      payloadObject: {
        version: "2.0",
        rawPath: "/auth/me",
        requestContext: { http: { method: "GET" } },
        cookies: ["dedalusweb_session=abc"],
      },
    },
  ]);
});

test("a request with no cookies is sent with an empty cookie list", async () => {
  let sentPayload;
  const authenticator = createAuthenticatorAnswering(async (_functionName, payloadObject) => {
    sentPayload = payloadObject;
    return { statusCode: 401 };
  });
  await authenticator.authenticateRequest({});
  assert.deepEqual(sentPayload.cookies, []);
});

test("any other status means the sign-in service is unavailable", async () => {
  for (const statusCode of [500, 503, 302, 404]) {
    const authenticator = createAuthenticatorAnswering(async () => ({ statusCode, body: "{}" }));
    await assert.rejects(authenticator.authenticateRequest({}), SignInServiceUnavailableError);
  }
});

test("a malformed response means the sign-in service is unavailable", async () => {
  const malformedResponses = [
    undefined,
    {},
    { statusCode: 200, body: "not json" },
    { statusCode: 200, body: JSON.stringify({ name: "No Email", apps: ["addresses"] }) },
    { statusCode: 200, body: JSON.stringify({ email: "", apps: ["addresses"] }) },
    { statusCode: 200 },
  ];
  for (const malformedResponse of malformedResponses) {
    const authenticator = createAuthenticatorAnswering(async () => malformedResponse);
    await assert.rejects(authenticator.authenticateRequest({}), SignInServiceUnavailableError);
  }
});

test("a failed invocation means the sign-in service is unavailable", async () => {
  const authenticator = createAuthenticatorAnswering(async () => {
    throw new Error("throttled");
  });
  await assert.rejects(authenticator.authenticateRequest({}), SignInServiceUnavailableError);
});
