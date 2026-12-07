/** Sliding-window limiter. In memory: valid because the app is a single process. */
export function buatPembatas(maks: number, jendelaMs = 60_000) {
  const catatan = new Map<string, number[]>();
  return (kunci: string, kini = Date.now()): boolean => {
    if (catatan.size > 10_000) {
      for (const [k, v] of catatan) if (v[v.length - 1]! <= kini - jendelaMs) catatan.delete(k);
    }
    const baru = (catatan.get(kunci) ?? []).filter((t) => t > kini - jendelaMs);
    const boleh = baru.length < maks;
    if (boleh) baru.push(kini);
    catatan.set(kunci, baru);
    return boleh;
  };
}
