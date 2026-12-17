// Run with: npm run test:api

const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  createAddressTableRepository,
  AddressNotFoundError,
  AddressStorageError,
} = require("./address-table-repository");

function buildAddress(overrides = {}) {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    lastName: "Baker",
    firstNames: "Dana",
    street: "9 Elm Ave",
    unit: "",
    city: "Austin",
    state: "TX",
    postalCode: "78701",
    associatedWith: "Emma",
    type: "Friend",
    tags: ["Party", "Wedding"],
    needsVerification: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-02T10:00:00.000Z",
    ...overrides,
  };
}

// A fake table that stores whatever PutItem receives and honors the two kinds of request the repository makes.
function createFakeTable({ pageSize = 100 } = {}) {
  const itemsById = new Map();
  const recordedCalls = [];

  async function callDynamoDb(commandName, input) {
    recordedCalls.push({ commandName, input });
    switch (commandName) {
      case "PutItem": {
        if (input.ConditionExpression && !itemsById.has(input.Item.id.S)) {
          throw Object.assign(new Error("condition failed"), { name: "ConditionalCheckFailedException" });
        }
        itemsById.set(input.Item.id.S, input.Item);
        return {};
      }
      case "GetItem":
        return itemsById.has(input.Key.id.S) ? { Item: itemsById.get(input.Key.id.S) } : {};
      case "DeleteItem": {
        if (!itemsById.has(input.Key.id.S)) {
          throw Object.assign(new Error("condition failed"), { name: "ConditionalCheckFailedException" });
        }
        itemsById.delete(input.Key.id.S);
        return {};
      }
      case "Scan": {
        const allItems = [...itemsById.values()];
        const firstIndex = input.ExclusiveStartKey ? Number(input.ExclusiveStartKey.offset.N) : 0;
        const pageOfItems = allItems.slice(firstIndex, firstIndex + pageSize);
        const nextIndex = firstIndex + pageSize;
        return {
          Items: pageOfItems,
          ...(nextIndex < allItems.length && { LastEvaluatedKey: { offset: { N: String(nextIndex) } } }),
        };
      }
      default:
        throw new Error(`unexpected command ${commandName}`);
    }
  }

  const repository = createAddressTableRepository({ tableName: "addresses", callDynamoDb });
  return { repository, itemsById, recordedCalls };
}

test("a saved address is found again exactly as it was given", async () => {
  const { repository } = createFakeTable();
  const address = buildAddress();

  await repository.saveAddress(address, { mustAlreadyExist: false });

  assert.deepEqual(await repository.findAddress(address.id), address);
});

test("addresses are stored with tags as a list of strings and booleans as BOOL", async () => {
  const { repository, itemsById } = createFakeTable();
  const address = buildAddress();

  await repository.saveAddress(address, { mustAlreadyExist: false });

  const storedItem = itemsById.get(address.id);
  assert.deepEqual(storedItem.tags, { L: [{ S: "Party" }, { S: "Wedding" }] });
  assert.deepEqual(storedItem.needsVerification, { BOOL: true });
  assert.deepEqual(storedItem.id, { S: address.id });
});

test("an address with no tags round-trips with an empty tag list", async () => {
  const { repository } = createFakeTable();
  const address = buildAddress({ tags: [], needsVerification: false });

  await repository.saveAddress(address, { mustAlreadyExist: false });

  assert.deepEqual(await repository.findAddress(address.id), address);
});

test("finding an address that is not stored returns null", async () => {
  const { repository } = createFakeTable();
  assert.equal(await repository.findAddress("missing"), null);
});

test("reads are strongly consistent and aimed at the configured table", async () => {
  const { repository, recordedCalls } = createFakeTable();

  await repository.findAddress("any");
  await repository.listAddresses();

  for (const { input } of recordedCalls) {
    assert.equal(input.TableName, "addresses");
    assert.equal(input.ConsistentRead, true);
  }
});

test("creating an address puts it with no condition", async () => {
  const { repository, recordedCalls } = createFakeTable();

  await repository.saveAddress(buildAddress(), { mustAlreadyExist: false });

  assert.equal(recordedCalls[0].input.ConditionExpression, undefined);
});

test("updating an address that exists replaces it", async () => {
  const { repository } = createFakeTable();
  const original = buildAddress();
  await repository.saveAddress(original, { mustAlreadyExist: false });

  const edited = buildAddress({ city: "Dallas" });
  await repository.saveAddress(edited, { mustAlreadyExist: true });

  assert.deepEqual(await repository.findAddress(original.id), edited);
});

test("updating an address that does not exist raises AddressNotFoundError and stores nothing", async () => {
  const { repository, recordedCalls, itemsById } = createFakeTable();

  await assert.rejects(repository.saveAddress(buildAddress(), { mustAlreadyExist: true }), AddressNotFoundError);

  assert.equal(recordedCalls[0].input.ConditionExpression, "attribute_exists(id)");
  assert.equal(itemsById.size, 0);
});

test("deleting an address removes it", async () => {
  const { repository } = createFakeTable();
  const address = buildAddress();
  await repository.saveAddress(address, { mustAlreadyExist: false });

  await repository.deleteAddress(address.id);

  assert.equal(await repository.findAddress(address.id), null);
});

test("deleting an address that does not exist raises AddressNotFoundError", async () => {
  const { repository, recordedCalls } = createFakeTable();

  await assert.rejects(repository.deleteAddress("missing"), AddressNotFoundError);

  assert.equal(recordedCalls[0].input.ConditionExpression, "attribute_exists(id)");
});

test("listing returns every address, following the scan across pages", async () => {
  const { repository, recordedCalls } = createFakeTable({ pageSize: 2 });
  const savedAddresses = [1, 2, 3, 4, 5].map((number) => buildAddress({ id: `id-${number}`, lastName: `Name${number}` }));
  for (const address of savedAddresses) {
    await repository.saveAddress(address, { mustAlreadyExist: false });
  }

  const listedAddresses = await repository.listAddresses();

  assert.deepEqual(listedAddresses, savedAddresses);
  const scanCalls = recordedCalls.filter((call) => call.commandName === "Scan");
  assert.equal(scanCalls.length, 3);
});

test("listing an empty table returns an empty list", async () => {
  const { repository } = createFakeTable();
  assert.deepEqual(await repository.listAddresses(), []);
});

test("unexpected failures are wrapped in AddressStorageError with the cause kept", async () => {
  const cause = new Error("throttled");
  const repository = createAddressTableRepository({
    tableName: "addresses",
    callDynamoDb: async () => {
      throw cause;
    },
  });

  const operations = [
    () => repository.listAddresses(),
    () => repository.findAddress("id"),
    () => repository.saveAddress(buildAddress(), { mustAlreadyExist: false }),
    () => repository.saveAddress(buildAddress(), { mustAlreadyExist: true }),
    () => repository.deleteAddress("id"),
  ];
  for (const operation of operations) {
    await assert.rejects(operation(), (error) => error instanceof AddressStorageError && error.cause === cause);
  }
});
