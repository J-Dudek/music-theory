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
      createAnalyser: () => ({ fftSize: 0 }),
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

  it('un refus arrivé après l’arrêt ne change plus rien', async () => {
    const fini = micro.demarrer();
    await vi.waitFor(() => expect(demandes).toHaveLength(1));
    micro.arreter();
    demandes[0]?.refuser(new DOMException('non', 'NotAllowedError'));
    await fini;
    expect(micro.etat()).toBe('arrete');
  });
});
