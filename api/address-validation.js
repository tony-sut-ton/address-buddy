// Decides whether a request body is an acceptable address, and if so produces
// the clean version that gets stored: strings trimmed, tags de-duplicated, and
// any fields we do not know about dropped. Every problem found is reported, not
// just the first, so the form can show them all at once.

const UNITED_STATES_AND_DISTRICT_ABBREVIATIONS = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME",
  "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI",
  "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
];
const ALLOWED_ASSOCIATED_WITH_VALUES = ["Emma", "Tony", "Both", "Margo"];
const ALLOWED_TYPE_VALUES = ["Family", "Friend", "Other"];
const POSTAL_CODE_PATTERN = /^\d{5}(-\d{4})?$/;
const MAXIMUM_TAG_COUNT = 10;
const MAXIMUM_TAG_LENGTH = 30;

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function removeDuplicateTagsIgnoringCase(tags) {
  const lowercasedTagsAlreadySeen = new Set();
  const uniqueTags = [];
  for (const tag of tags) {
    const lowercasedTag = tag.toLowerCase();
    if (!lowercasedTagsAlreadySeen.has(lowercasedTag)) {
      lowercasedTagsAlreadySeen.add(lowercasedTag);
      uniqueTags.push(tag);
    }
  }
  return uniqueTags;
}

function validateAddressInput(requestBody) {
  if (!isPlainObject(requestBody)) {
    return { problems: [{ field: "body", message: "must be a JSON object" }] };
  }

  const problems = [];

  function readTextField({ field, isRequired, maximumLength }) {
    const rawValue = requestBody[field];
    if (rawValue === undefined) {
      if (isRequired) problems.push({ field, message: "is required" });
      return "";
    }
    if (typeof rawValue !== "string") {
      problems.push({ field, message: "must be text" });
      return "";
    }
    const trimmedValue = rawValue.trim();
    if (isRequired && trimmedValue === "") {
      problems.push({ field, message: "is required" });
    } else if (trimmedValue.length > maximumLength) {
      problems.push({ field, message: `must be at most ${maximumLength} characters` });
    }
    return trimmedValue;
  }

  function readChoiceField({ field, allowedValues }) {
    const rawValue = requestBody[field];
    if (rawValue === undefined) {
      problems.push({ field, message: "is required" });
      return "";
    }
    if (typeof rawValue !== "string") {
      problems.push({ field, message: "must be text" });
      return "";
    }
    const trimmedValue = rawValue.trim();
    if (!allowedValues.includes(trimmedValue)) {
      problems.push({ field, message: `must be one of ${allowedValues.join(", ")}` });
    }
    return trimmedValue;
  }

  function readTags() {
    const rawTags = requestBody.tags;
    if (rawTags === undefined) return [];
    if (!Array.isArray(rawTags) || rawTags.some((tag) => typeof tag !== "string")) {
      problems.push({ field: "tags", message: "must be a list of text values" });
      return [];
    }
    if (rawTags.length > MAXIMUM_TAG_COUNT) {
      problems.push({ field: "tags", message: `must have at most ${MAXIMUM_TAG_COUNT} tags` });
    }
    const trimmedTags = rawTags.map((tag) => tag.trim());
    if (trimmedTags.some((tag) => tag.length < 1 || tag.length > MAXIMUM_TAG_LENGTH)) {
      problems.push({ field: "tags", message: `each tag must be 1 to ${MAXIMUM_TAG_LENGTH} characters` });
    }
    return removeDuplicateTagsIgnoringCase(trimmedTags);
  }

  function readNeedsVerification() {
    const rawValue = requestBody.needsVerification;
    if (rawValue === undefined) return false;
    if (typeof rawValue !== "boolean") {
      problems.push({ field: "needsVerification", message: "must be true or false" });
      return false;
    }
    return rawValue;
  }

  const lastName = readTextField({ field: "lastName", isRequired: true, maximumLength: 80 });
  const firstNames = readTextField({ field: "firstNames", isRequired: false, maximumLength: 120 });
  const street = readTextField({ field: "street", isRequired: true, maximumLength: 120 });
  const unit = readTextField({ field: "unit", isRequired: false, maximumLength: 40 });
  const city = readTextField({ field: "city", isRequired: true, maximumLength: 80 });
  const state = readChoiceField({ field: "state", allowedValues: UNITED_STATES_AND_DISTRICT_ABBREVIATIONS });
  const postalCode = readTextField({ field: "postalCode", isRequired: true, maximumLength: 10 });
  if (postalCode !== "" && !POSTAL_CODE_PATTERN.test(postalCode)) {
    problems.push({ field: "postalCode", message: "must look like 12345 or 12345-6789" });
  }
  const associatedWith = readChoiceField({ field: "associatedWith", allowedValues: ALLOWED_ASSOCIATED_WITH_VALUES });
  const type = readChoiceField({ field: "type", allowedValues: ALLOWED_TYPE_VALUES });
  const tags = readTags();
  const needsVerification = readNeedsVerification();

  if (problems.length > 0) {
    return { problems };
  }
  return {
    address: { lastName, firstNames, street, unit, city, state, postalCode, associatedWith, type, tags, needsVerification },
  };
}

module.exports = { validateAddressInput };
