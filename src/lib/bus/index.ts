import { EventEmitter } from 'node:events';
import type { NamaEvent } from './nama.ts';

export interface EventBus {
  id: number;
  nama: NamaEvent;
  data: object;
}

/** The only surface the app uses, so Redis or Postgres LISTEN/NOTIFY can replace it later. */
export interface Bus {
  publish(channel: string, event: Omit<EventBus, 'id'>): void;
  /** Returns the unsubscribe function. */
  subscribe(channel: string, handler: (event: EventBus) => void): () => void;
  /** Id of the latest published event, for snapshots. */
  idTerakhir(): number;
}

/** In-process bus: enough for the single Node process Gilira runs as. */
export function buatBusLokal(): Bus {
  const emitter = new EventEmitter().setMaxListeners(0);
  let id = 0;
  return {
    publish(channel, event) {
      emitter.emit(channel, { ...event, id: ++id });
    },
    subscribe(channel, handler) {
      // A failing subscriber must not break the request that published after its commit.
      const aman = (e: EventBus) => {
        try {
          handler(e);
        } catch (galat) {
          console.error('bus: subscriber gagal', galat);
        }
      };
      emitter.on(channel, aman);
      return () => emitter.off(channel, aman);
    },
    idTerakhir: () => id,
  };
}

export const bus = buatBusLokal();

export const kanalInstansi = (instansiId: number) => `instansi:${instansiId}`;

export const kabarkan = (instansiId: number, nama: NamaEvent, data: object) =>
  bus.publish(kanalInstansi(instansiId), { nama, data });
