import { describe, expect, it } from 'vitest';
import { direBilanRythme } from './bilan';

describe('direBilanRythme', () => {
  it('dit seulement ce qui compte', () => {
    expect(direBilanRythme({ total: 11, fausses: [], malPlacees: [], enTrop: 0 })).toBe(
      '11 notes sur 11, justes et en rythme.',
    );
    expect(
      direBilanRythme({ total: 4, fausses: ['la3'], malPlacees: ['si3', 'si3'], enTrop: 2 }),
    ).toBe(
      '1 note sur 4, justes et en rythme. Fausse note : la3. Pas à temps : si3. 2 notes en trop.',
    );
  });
});
