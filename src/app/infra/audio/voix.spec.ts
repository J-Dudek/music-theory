import { describe, expect, it } from 'vitest';
import { choisirVoix } from './voix';

const voix = (lang: string, localService: boolean, name = lang) =>
  ({ lang, localService, name }) as SpeechSynthesisVoice;

describe('choisirVoix', () => {
  it('préfère une voix française locale, en français de France', () => {
    const choisie = choisirVoix([
      voix('en-US', true),
      voix('fr-FR', false, 'distante'),
      voix('fr-CA', true, 'québécoise'),
      voix('fr-FR', true, 'locale'),
    ]);
    expect(choisie?.name).toBe('locale');
  });

  it('se contente d’une voix distante, et renonce sans voix française', () => {
    expect(choisirVoix([voix('fr-FR', false)])?.lang).toBe('fr-FR');
    expect(choisirVoix([voix('en-GB', true)])).toBeNull();
  });
});
