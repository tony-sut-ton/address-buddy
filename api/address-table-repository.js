// Reads and writes addresses in the DynamoDB table (one row per address, keyed
// by `id`). It converts between our plain address objects and DynamoDB's typed
// attribute format, so nothing else needs to know that format exists.
//
// `callDynamoDb(commandName, input)` runs one DynamoDB command ("GetItem",
// "PutItem", "DeleteItem" or "Scan") and returns its output. It is passed in so
// tests can supply a fake table (see lambda-entrypoint.js for the real one).

class AddressNotFoundError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "AddressNotFoundError";
  }
}

class AddressStorageError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "AddressStorageError";
  }
}

function convertAddressToTableItem(address) {
  return {
    id: { S: address.id },
    lastName: { S: address.lastName },
    firstNames: { S: address.firstNames },
    street: { S: address.street },
    unit: { S: address.unit },
    city: { S: address.city },
    state: { S: address.state },
    postalCode: { S: address.postalCode },
    associatedWith: { S: address.associatedWith },
    type: { S: address.type },
    tags: { L: address.tags.map((tag) => ({ S: tag })) },
    needsVerification: { BOOL: address.needsVerification },
    createdAt: { S: address.createdAt },
    updatedAt: { S: address.updatedAt },
  };
}

function convertTableItemToAddress(tableItem) {
  return {
    id: tableItem.id.S,
    lastName: tableItem.lastName.S,
    firstNames: tableItem.firstNames.S,
    street: tableItem.street.S,
    unit: tableItem.unit.S,
    city: tableItem.city.S,
    state: tableItem.state.S,
    postalCode: tableItem.postalCode.S,
    associatedWith: tableItem.associatedWith.S,
    type: tableItem.type.S,
    tags: tableItem.tags.L.map((tag) => tag.S),
    needsVerification: tableItem.needsVerification.BOOL,
    createdAt: tableItem.createdAt.S,
    updatedAt: tableItem.updatedAt.S,
  };
}

function createAddressTableRepository({ tableName, callDynamoDb }) {
  async function callDynamoDbOrWrapFailure(commandName, input) {
    try {
      return await callDynamoDb(commandName, input);
    } catch (cause) {
      if (cause?.name === "ConditionalCheckFailedException") {
        throw new AddressNotFoundError("No address exists with that id", { cause });
      }
      throw new AddressStorageError(`The address table ${commandName} call failed`, { cause });
    }
  }

  async function listAddresses() {
    const addresses = [];
    let exclusiveStartKey;
    do {
      const scanOutput = await callDynamoDbOrWrapFailure("Scan", {
        TableName: tableName,
        ConsistentRead: true,
        ...(exclusiveStartKey && { ExclusiveStartKey: exclusiveStartKey }),
      });
      addresses.push(...(scanOutput.Items ?? []).map(convertTableItemToAddress));
      exclusiveStartKey = scanOutput.LastEvaluatedKey;
    } while (exclusiveStartKey);
    return addresses;
  }

  async function findAddress(addressId) {
    const getItemOutput = await callDynamoDbOrWrapFailure("GetItem", {
      TableName: tableName,
      Key: { id: { S: addressId } },
      ConsistentRead: true,
    });
    return getItemOutput.Item ? convertTableItemToAddress(getItemOutput.Item) : null;
  }

  // Throws AddressNotFoundError when `mustAlreadyExist` is set and no such address is stored.
  async function saveAddress(address, { mustAlreadyExist }) {
    await callDynamoDbOrWrapFailure("PutItem", {
      TableName: tableName,
      Item: convertAddressToTableItem(address),
      ...(mustAlreadyExist && { ConditionExpression: "attribute_exists(id)" }),
    });
  }

  // Throws AddressNotFoundError when no such address is stored.
  async function deleteAddress(addressId) {
    await callDynamoDbOrWrapFailure("DeleteItem", {
      TableName: tableName,
      Key: { id: { S: addressId } },
      ConditionExpression: "attribute_exists(id)",
    });
  }

  return { listAddresses, findAddress, saveAddress, deleteAddress };
}

module.exports = { createAddressTableRepository, AddressNotFoundError, AddressStorageError };
