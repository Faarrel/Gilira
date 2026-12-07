const formatter = new Map<string, Intl.DateTimeFormat>();

/** Calendar date, weekday (0 = Sunday) and HH:MM of `kini` in time zone `zona`. */
export function waktuLokal(kini: Date, zona: string) {
  let f = formatter.get(zona);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zona,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    });
    formatter.set(zona, f);
  }
  const b = Object.fromEntries(f.formatToParts(kini).map((p) => [p.type, p.value]));
  return {
    tanggal: `${b.year}-${b.month}-${b.day}`,
    hari: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(b.weekday!),
    jam: `${b.hour}:${b.minute}`,
  };
}
