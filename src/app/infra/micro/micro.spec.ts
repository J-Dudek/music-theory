import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HorlogeAudio } from '../audio/horloge';
import { Micro } from './micro';

function fauxFlux() {
  const piste = { stop: vi.fn() };
  return { piste, flux: { getTracks: () => [piste] } as unknown as MediaStream };
}

describe('Micro', () => {
  let demandes: { accorder: (f: MediaStream) => void; refuser: (e: unknown) => void }[];
  let micro: Micro;
  let remplir: (t: Float32Array) => void;

  beforeEach(() => {
    demandes = [];
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: () =>
          new Promise<MediaStream>((accorder, refuser) => demandes.push({ accorder, refuser })),
      },
    });
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    const contexte = {
      sampleRate: 48_000,
      createMediaStreamSource: () => ({ connect: vi.fn(), disconnect: vi.fn() }),
      createAnalyser: () => ({
        fftSize: 0,
        getFloatTimeDomainData: (t: Float32Array) => remplir(t),
      }),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: HorlogeAudio, useValue: { activer: () => Promise.resolve(contexte) } },
      ],
    });
    micro = TestBed.inject(Micro);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('coupe le micro à l’arrêt', async () => {
    const { flux, piste } = fauxFlux();
    const fini = micro.demarrer();
    await vi.waitFor(() => expect(demandes).toHaveLength(1));
    demandes[0]?.accorder(flux);
    await fini;
    expect(micro.etat()).toBe('ecoute');
    micro.arreter();
    expect(piste.stop).toHaveBeenCalled();
    expect(micro.etat()).toBe('arrete');
  });

  it('arrêté puis relancé pendant l’autorisation : un seul flux reste ouvert', async () => {
    const [a, b] = [fauxFlux(), fauxFlux()];
    const premier = micro.demarrer();
    await vi.waitFor(() => expect(demandes).toHaveLength(1));
    micro.arreter();
    const second = micro.demarrer();
    await vi.waitFor(() => expect(demandes).toHaveLength(2));
    demandes[0]?.accorder(a.flux);
    demandes[1]?.accorder(b.flux);
    await Promise.all([premier, second]);
    expect(a.piste.stop).toHaveBeenCalled();
    expect(b.piste.stop).not.toHaveBeenCalled();
    micro.arreter();
    expect(b.piste.stop).toHaveBeenCalled();
  });

  it('le son arrêté, la lecture directe retombe avant la lecture affichée', async () => {
    let image: (ms: number) => void = () => undefined;
    let volume = 0.5;
    vi.stubGlobal('requestAnimationFrame', (f: (ms: number) => void) => {
      image = f;
      return 1;
    });
    remplir = (t) =>
      t.forEach((_, i) => (t[i] = volume * Math.sin((2 * Math.PI * 440 * i) / 48_000)));
    const fini = micro.demarrer();
    await vi.waitFor(() => expect(demandes).toHaveLength(1));
    demandes[0]?.accorder(fauxFlux().flux);
    await fini;
    image(1_000);
    expect(micro.frequenceDirecte()).toBeCloseTo(440, 0);
    volume = 0;
    image(1_050);
    expect(micro.frequenceDirecte()).not.toBeNull();
    image(1_150);
    expect(micro.frequenceDirecte()).toBeNull();
    expect(micro.frequence()).toBeCloseTo(440, 0);
    image(1_700);
    expect(micro.frequence()).toBeNull();
  });

  it('un refus arrivé après l’arrêt ne change plus rien', async () => {
    const fini = micro.demarrer();
    await vi.waitFor(() => expect(demandes).toHaveLength(1));
    micro.arreter();
    demandes[0]?.refuser(new DOMException('non', 'NotAllowedError'));
    await fini;
    expect(micro.etat()).toBe('arrete');
  });
});
