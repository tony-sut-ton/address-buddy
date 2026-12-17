// The Lambda's entry point. It is the only file that touches AWS: it reads the
// configuration, builds the real DynamoDB and Lambda callers, and hands them to
// the request handler. Everything else is plain logic that tests can exercise
// without AWS.
//
// The AWS SDK v3 clients used here are provided by the Node 22 Lambda runtime.

const { randomUUID } = require("node:crypto");

const {
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
  DeleteItemCommand,
  ScanCommand,
} = require("@aws-sdk/client-dynamodb");
const { LambdaClient, InvokeCommand } = require("@aws-sdk/client-lambda");

const { createAddressApiRequestHandler } = require("./address-api-request-handler");
const { createAddressTableRepository } = require("./address-table-repository");
const { createSignedInUserAuthenticator } = require("./signed-in-user-authenticator");

class ApiConfigurationError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "ApiConfigurationError";
  }
}

class SignInServiceInvocationError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "SignInServiceInvocationError";
  }
}

function readRequiredEnvironmentVariable(variableName) {
  const value = process.env[variableName];
  if (!value) {
    throw new ApiConfigurationError(`Missing environment variable ${variableName}`);
  }
  return value;
}

function buildAddressApiRequestHandler() {
  const addressTableName = readRequiredEnvironmentVariable("ADDRESS_TABLE_NAME");
  const signInServiceFunctionName = readRequiredEnvironmentVariable("AUTH_SERVICE_FUNCTION_NAME");
  const dynamoDbClient = new DynamoDBClient({});
  const lambdaClient = new LambdaClient({});

  const dynamoDbCommandClassesByName = {
    GetItem: GetItemCommand,
    PutItem: PutItemCommand,
    DeleteItem: DeleteItemCommand,
    Scan: ScanCommand,
  };

  async function invokeSignInService(functionName, payloadObject) {
    const invocationOutput = await lambdaClient.send(
      new InvokeCommand({
        FunctionName: functionName,
        InvocationType: "RequestResponse",
        Payload: JSON.stringify(payloadObject),
      }),
    );
    const responseText = Buffer.from(invocationOutput.Payload).toString("utf8");
    if (invocationOutput.FunctionError) {
      throw new SignInServiceInvocationError(`The sign-in service failed: ${invocationOutput.FunctionError}`);
    }
    return JSON.parse(responseText);
  }

  return createAddressApiRequestHandler({
    addressRepository: createAddressTableRepository({
      tableName: addressTableName,
      callDynamoDb: (commandName, input) => dynamoDbClient.send(new dynamoDbCommandClassesByName[commandName](input)),
    }),
    signedInUserAuthenticator: createSignedInUserAuthenticator({
      signInServiceFunctionName,
      invokeFunction: invokeSignInService,
    }),
    generateAddressId: randomUUID,
    readCurrentTimestamp: () => new Date().toISOString(),
  });
}

let addressApiRequestHandler;

exports.handler = async (event) => {
  // Building is synchronous, so a failed start-up leaves nothing cached and the next request retries it.
  addressApiRequestHandler ??= buildAddressApiRequestHandler();
  return addressApiRequestHandler(event);
};
