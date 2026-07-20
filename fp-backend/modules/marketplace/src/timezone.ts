export type ZonedSlot = { date: string; weekday: number; startMinute: number };

function formatter(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

function parts(value: Date, timeZone: string): Record<string, number> {
  const result: Record<string, number> = {};
  for (const part of formatter(timeZone).formatToParts(value)) {
    if (part.type !== 'literal') result[part.type] = Number(part.value);
  }
  return result;
}

export function assertTimeZone(timeZone: string): void {
  try {
    formatter(timeZone).format(new Date());
  } catch {
    throw new RangeError('INVALID_TIMEZONE');
  }
}

export function zonedDateTimeToUtc(date: string, minuteOfDay: number, timeZone: string): Date {
  assertTimeZone(timeZone);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new RangeError('INVALID_LOCAL_DATE');
  const target = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Math.floor(minuteOfDay / 60),
    minute: minuteOfDay % 60,
  };
  const targetEpoch = Date.UTC(
    target.year,
    target.month - 1,
    target.day,
    target.hour,
    target.minute,
  );
  let guess = targetEpoch;
  for (let iteration = 0; iteration < 4; iteration += 1) {
    const observed = parts(new Date(guess), timeZone);
    const observedEpoch = Date.UTC(
      observed.year!,
      observed.month! - 1,
      observed.day,
      observed.hour,
      observed.minute,
    );
    guess += targetEpoch - observedEpoch;
  }
  const result = new Date(guess);
  const final = parts(result, timeZone);
  if (
    final.year !== target.year ||
    final.month !== target.month ||
    final.day !== target.day ||
    final.hour !== target.hour ||
    final.minute !== target.minute
  )
    throw new RangeError('NONEXISTENT_LOCAL_TIME');
  return result;
}

export function toZonedSlot(value: Date, timeZone: string): ZonedSlot {
  const result = parts(value, timeZone);
  const date = `${String(result.year).padStart(4, '0')}-${String(result.month).padStart(2, '0')}-${String(result.day).padStart(2, '0')}`;
  return {
    date,
    weekday: new Date(`${date}T00:00:00.000Z`).getUTCDay(),
    startMinute: result.hour! * 60 + result.minute!,
  };
}

export function addPlainDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(value.getTime())) throw new RangeError('INVALID_LOCAL_DATE');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function weekdayOffsetFromMonday(weekday: number): number {
  return (weekday + 6) % 7;
}
