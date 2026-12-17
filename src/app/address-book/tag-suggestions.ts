export const MAXIMUM_TAG_SUGGESTION_COUNT = 8;

/**
 * Suggests known tags that contain the typed text, ignoring letter case and leaving out
 * tags the address already has. Tags that start with the typed text come first.
 */
export function findTagSuggestions(
  knownTags: readonly string[],
  typedText: string,
  tagsAlreadyChosen: readonly string[],
): string[] {
  const lowerCaseTypedText = typedText.trim().toLowerCase();
  const chosenTagsInLowerCase = tagsAlreadyChosen.map((tag) => tag.toLowerCase());
  const tagsNotYetChosen = knownTags.filter(
    (tag) => !chosenTagsInLowerCase.includes(tag.toLowerCase()),
  );
  const matchingTags = tagsNotYetChosen.filter((tag) =>
    tag.toLowerCase().includes(lowerCaseTypedText),
  );
  const tagsStartingWithTypedText = matchingTags.filter((tag) =>
    tag.toLowerCase().startsWith(lowerCaseTypedText),
  );
  const tagsContainingTypedTextLater = matchingTags.filter(
    (tag) => !tag.toLowerCase().startsWith(lowerCaseTypedText),
  );
  const rankedSuggestions = [...tagsStartingWithTypedText, ...tagsContainingTypedTextLater];
  return rankedSuggestions.slice(0, MAXIMUM_TAG_SUGGESTION_COUNT);
}

/**
 * Turns typed text into a tag. When a known tag matches apart from letter case, its
 * spelling wins, so "christmas" never becomes a second tag next to "Christmas".
 */
export function resolveTagSpelling(typedText: string, knownTags: readonly string[]): string {
  const textWithoutCommas = typedText.replace(/,/g, ' ');
  const cleanedTag = textWithoutCommas.replace(/\s+/g, ' ').trim();
  const lowerCaseCleanedTag = cleanedTag.toLowerCase();
  const knownTagWithSameSpelling = knownTags.find(
    (knownTag) => knownTag.toLowerCase() === lowerCaseCleanedTag,
  );
  return knownTagWithSameSpelling ?? cleanedTag;
}

export function tagsWithTagAdded(chosenTags: readonly string[], addedTag: string): string[] {
  const lowerCaseAddedTag = addedTag.toLowerCase();
  const isAlreadyChosen = chosenTags.some((tag) => tag.toLowerCase() === lowerCaseAddedTag);
  if (addedTag === '' || isAlreadyChosen) {
    return [...chosenTags];
  }
  return [...chosenTags, addedTag];
}
