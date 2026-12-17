// Run with: npm run test:api

const assert = require("node:assert/strict");
const { test } = require("node:test");

const { validateAddressInput } = require("./address-validation");

function buildValidRequestBody(overrides = {}) {
  return {
    lastName: "Baker",
    firstNames: "Dana",
    street: "9 Elm Ave",
    unit: "#3",
    city: "Austin",
    state: "TX",
    postalCode: "78701",
    associatedWith: "Emma",
    type: "Friend",
    tags: ["Party"],
    needsVerification: true,
    ...overrides,
  };
}

function findProblemFields(validationResult) {
  return validationResult.problems.map((problem) => problem.field);
}

test("a complete valid body produces the address unchanged", () => {
  const validationResult = validateAddressInput(buildValidRequestBody());
  assert.deepEqual(validationResult, { address: buildValidRequestBody() });
});

test("optional fields default to empty text, no tags, and not needing verification", () => {
  const validationResult = validateAddressInput({
    lastName: "Baker",
    street: "9 Elm Ave",
    city: "Austin",
    state: "TX",
    postalCode: "78701",
    associatedWith: "Emma",
    type: "Friend",
  });
  assert.equal(validationResult.address.firstNames, "");
  assert.equal(validationResult.address.unit, "");
  assert.deepEqual(validationResult.address.tags, []);
  assert.equal(validationResult.address.needsVerification, false);
});

test("strings are trimmed", () => {
  const validationResult = validateAddressInput(
    buildValidRequestBody({ lastName: "  Baker ", street: " 9 Elm Ave  ", state: " TX ", postalCode: " 78701 " }),
  );
  assert.equal(validationResult.address.lastName, "Baker");
  assert.equal(validationResult.address.street, "9 Elm Ave");
  assert.equal(validationResult.address.state, "TX");
  assert.equal(validationResult.address.postalCode, "78701");
});

test("unknown extra fields are ignored and never returned", () => {
  const validationResult = validateAddressInput(buildValidRequestBody({ id: "forged", createdAt: "x", sneaky: 1 }));
  assert.equal("id" in validationResult.address, false);
  assert.equal("createdAt" in validationResult.address, false);
  assert.equal("sneaky" in validationResult.address, false);
});

test("a body that is not a JSON object is rejected", () => {
  for (const notAnObject of [null, "text", 5, [], undefined]) {
    assert.deepEqual(findProblemFields(validateAddressInput(notAnObject)), ["body"]);
  }
});

test("required text fields must be present and not blank", () => {
  for (const field of ["lastName", "street", "city", "postalCode"]) {
    assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ [field]: undefined }))), [field]);
    assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ [field]: "   " }))), [field]);
  }
});

test("text fields enforce their maximum lengths", () => {
  const maximumLengthsByField = { lastName: 80, firstNames: 120, street: 120, unit: 40, city: 80 };
  for (const [field, maximumLength] of Object.entries(maximumLengthsByField)) {
    const atLimit = validateAddressInput(buildValidRequestBody({ [field]: "a".repeat(maximumLength) }));
    assert.ok(atLimit.address, `${field} at ${maximumLength} should be accepted`);
    const overLimit = validateAddressInput(buildValidRequestBody({ [field]: "a".repeat(maximumLength + 1) }));
    assert.deepEqual(findProblemFields(overLimit), [field]);
  }
});

test("the length limit applies after trimming", () => {
  const validationResult = validateAddressInput(buildValidRequestBody({ lastName: ` ${"a".repeat(80)} ` }));
  assert.ok(validationResult.address);
});

test("text fields reject values that are not text", () => {
  for (const field of ["lastName", "firstNames", "street", "unit", "city", "state", "postalCode"]) {
    assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ [field]: 42 }))), [field]);
  }
});

test("state must be one of the 50 states or DC", () => {
  assert.ok(validateAddressInput(buildValidRequestBody({ state: "DC" })).address);
  assert.ok(validateAddressInput(buildValidRequestBody({ state: "WY" })).address);
  assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ state: "ZZ" }))), ["state"]);
  assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ state: "tx" }))), ["state"]);
  assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ state: undefined }))), ["state"]);
});

test("postal code must be five digits, optionally followed by a dash and four digits", () => {
  assert.ok(validateAddressInput(buildValidRequestBody({ postalCode: "12345-6789" })).address);
  for (const badPostalCode of ["1234", "123456", "12345-678", "abcde", "12345 6789"]) {
    assert.deepEqual(
      findProblemFields(validateAddressInput(buildValidRequestBody({ postalCode: badPostalCode }))),
      ["postalCode"],
    );
  }
});

test("associatedWith must be Emma, Tony, Both, or Margo", () => {
  for (const allowedValue of ["Emma", "Tony", "Both", "Margo"]) {
    assert.ok(validateAddressInput(buildValidRequestBody({ associatedWith: allowedValue })).address);
  }
  assert.deepEqual(
    findProblemFields(validateAddressInput(buildValidRequestBody({ associatedWith: "Nobody" }))),
    ["associatedWith"],
  );
  assert.deepEqual(
    findProblemFields(validateAddressInput(buildValidRequestBody({ associatedWith: undefined }))),
    ["associatedWith"],
  );
});

test("type must be Family, Friend, or Other", () => {
  for (const allowedValue of ["Family", "Friend", "Other"]) {
    assert.ok(validateAddressInput(buildValidRequestBody({ type: allowedValue })).address);
  }
  assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ type: "Enemy" }))), ["type"]);
  assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ type: undefined }))), ["type"]);
});

test("tags are trimmed", () => {
  const validationResult = validateAddressInput(buildValidRequestBody({ tags: ["  Party ", "Wedding"] }));
  assert.deepEqual(validationResult.address.tags, ["Party", "Wedding"]);
});

test("duplicate tags are removed ignoring case, keeping the first spelling", () => {
  const validationResult = validateAddressInput(buildValidRequestBody({ tags: ["Christmas", "party", "CHRISTMAS", "Party"] }));
  assert.deepEqual(validationResult.address.tags, ["Christmas", "party"]);
});

test("tags must be a list of text values", () => {
  assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ tags: "Party" }))), ["tags"]);
  assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ tags: ["Party", 5] }))), ["tags"]);
});

test("at most ten tags are allowed", () => {
  const tenTags = Array.from({ length: 10 }, (_, index) => `tag${index}`);
  assert.ok(validateAddressInput(buildValidRequestBody({ tags: tenTags })).address);
  const elevenTags = [...tenTags, "tag10"];
  assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ tags: elevenTags }))), ["tags"]);
});

test("each tag must be 1 to 30 characters after trimming", () => {
  assert.ok(validateAddressInput(buildValidRequestBody({ tags: ["a".repeat(30)] })).address);
  assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ tags: ["a".repeat(31)] }))), ["tags"]);
  assert.deepEqual(findProblemFields(validateAddressInput(buildValidRequestBody({ tags: ["   "] }))), ["tags"]);
});

test("needsVerification must be a boolean when given", () => {
  assert.deepEqual(
    findProblemFields(validateAddressInput(buildValidRequestBody({ needsVerification: "yes" }))),
    ["needsVerification"],
  );
});

test("every problem is reported, not just the first", () => {
  const validationResult = validateAddressInput({
    lastName: "",
    street: 5,
    state: "ZZ",
    postalCode: "abc",
    associatedWith: "Nobody",
    type: "Enemy",
    tags: "Party",
    needsVerification: "yes",
  });
  assert.deepEqual(findProblemFields(validationResult), [
    "lastName",
    "street",
    "city",
    "state",
    "postalCode",
    "associatedWith",
    "type",
    "tags",
    "needsVerification",
  ]);
  for (const problem of validationResult.problems) {
    assert.equal(typeof problem.message, "string");
  }
});
