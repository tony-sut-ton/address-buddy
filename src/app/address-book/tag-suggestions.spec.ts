import {
  MAXIMUM_TAG_SUGGESTION_COUNT,
  findTagSuggestions,
  resolveTagSpelling,
  tagsWithTagAdded,
} from './tag-suggestions';

describe('tag suggestions', () => {
  const knownTags = ['Bar Mitzvah', 'Book club', 'Christmas', 'Christmas Eve', 'Party', 'Wedding'];

  describe('findTagSuggestions', () => {
    it('matches typed text anywhere in a tag, ignoring letter case', () => {
      expect(findTagSuggestions(knownTags, 'ch', [])).toEqual(['Christmas', 'Christmas Eve']);
      expect(findTagSuggestions(knownTags, 'MITZ', [])).toEqual(['Bar Mitzvah']);
    });

    it('lists tags that start with the typed text before tags that contain it later', () => {
      expect(findTagSuggestions(knownTags, 'b', [])).toEqual(['Bar Mitzvah', 'Book club']);
      expect(findTagSuggestions(knownTags, 'a', [])).toEqual([
        'Bar Mitzvah',
        'Christmas',
        'Christmas Eve',
        'Party',
      ]);
    });

    it('leaves out tags the address already has, ignoring letter case', () => {
      expect(findTagSuggestions(knownTags, 'christ', ['christmas'])).toEqual(['Christmas Eve']);
    });

    it('offers every unchosen tag when nothing is typed, up to the limit', () => {
      const manyTags = Array.from({ length: 12 }, (_, index) => `Tag ${index}`);

      expect(findTagSuggestions(knownTags, '', ['Party'])).toEqual([
        'Bar Mitzvah',
        'Book club',
        'Christmas',
        'Christmas Eve',
        'Wedding',
      ]);
      expect(findTagSuggestions(manyTags, '', [])).toHaveLength(MAXIMUM_TAG_SUGGESTION_COUNT);
    });

    it('suggests nothing when no tag matches', () => {
      expect(findTagSuggestions(knownTags, 'zzz', [])).toEqual([]);
    });
  });

  describe('resolveTagSpelling', () => {
    it('reuses the spelling of a known tag that matches apart from letter case', () => {
      expect(resolveTagSpelling('christmas', knownTags)).toBe('Christmas');
    });

    it('keeps a new tag as typed, trimmed, without commas', () => {
      expect(resolveTagSpelling('  Graduation,  ', knownTags)).toBe('Graduation');
      expect(resolveTagSpelling('Baby   shower', knownTags)).toBe('Baby shower');
    });
  });

  describe('tagsWithTagAdded', () => {
    it('adds a tag without changing the original list', () => {
      const chosenTags = ['Party'];

      expect(tagsWithTagAdded(chosenTags, 'Wedding')).toEqual(['Party', 'Wedding']);
      expect(chosenTags).toEqual(['Party']);
    });

    it('ignores a tag that is already chosen in another letter case, or empty', () => {
      expect(tagsWithTagAdded(['Party'], 'party')).toEqual(['Party']);
      expect(tagsWithTagAdded(['Party'], '')).toEqual(['Party']);
    });
  });
});
