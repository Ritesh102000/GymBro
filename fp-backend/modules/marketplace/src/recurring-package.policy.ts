import type { RecurringSelectionDto } from './dto/marketplace.dto';
import { addPlainDays } from './timezone';

export const PACKAGE_WEEKS = 3;
export const MIN_DAYS_PER_WEEK = 3;
export const MAX_DAYS_PER_WEEK = 6;
export const SESSION_MINUTES = 60;
export const PACKAGE_HOLD_MINUTES = 10;
export const PACKAGE_POLICY_VERSION = 'recurring-3-week-2026-02';

export function validateSelections(selections: RecurringSelectionDto[]): void {
  if (selections.length < MIN_DAYS_PER_WEEK || selections.length > MAX_DAYS_PER_WEEK)
    throw new RangeError('PACKAGE_DAYS_OUT_OF_RANGE');
  const weekdays = new Set(selections.map((selection) => selection.weekday));
  if (weekdays.size !== selections.length) throw new RangeError('PACKAGE_WEEKDAY_DUPLICATE');
  if (selections.some((selection) => selection.weekday < 1 || selection.weekday > 6))
    throw new RangeError('PACKAGE_TRAINING_DAY_OUT_OF_RANGE');
}

export function validatePackageStart(startDate: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new RangeError('INVALID_PACKAGE_START_DATE');
  const date = new Date(`${startDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== startDate)
    throw new RangeError('INVALID_PACKAGE_START_DATE');
  if (date.getUTCDay() === 0) throw new RangeError('PACKAGE_START_SUNDAY_NOT_ALLOWED');
}

export function recurringDate(startDate: string, weekday: number, occurrence: number): string {
  validatePackageStart(startDate);
  const startWeekday = new Date(`${startDate}T00:00:00.000Z`).getUTCDay();
  const offset = (weekday - startWeekday + 7) % 7;
  return addPlainDays(startDate, offset + occurrence * 7);
}

export function targetSchedule(
  startDate: string,
  selections: RecurringSelectionDto[],
): Array<{
  weekIndex: number;
  dayOrdinal: number;
  weekday: number;
  date: string;
  startMinute: number;
}> {
  validatePackageStart(startDate);
  validateSelections(selections);
  const startWeekday = new Date(`${startDate}T00:00:00.000Z`).getUTCDay();
  const ordered = [...selections].sort(
    (left, right) =>
      ((left.weekday - startWeekday + 7) % 7) - ((right.weekday - startWeekday + 7) % 7),
  );
  return Array.from({ length: PACKAGE_WEEKS }, (_, weekIndex) =>
    ordered.map((selection, dayOrdinal) => ({
      weekIndex,
      dayOrdinal,
      weekday: selection.weekday,
      date: recurringDate(startDate, selection.weekday, weekIndex),
      startMinute: selection.start_minute,
    })),
  ).flat();
}

export function packageTotalPaise(sessionPricePaise: number, daysPerWeek: number): number {
  if (!Number.isSafeInteger(sessionPricePaise) || sessionPricePaise <= 0)
    throw new RangeError('INVALID_SESSION_PRICE');
  if (daysPerWeek < MIN_DAYS_PER_WEEK || daysPerWeek > MAX_DAYS_PER_WEEK)
    throw new RangeError('PACKAGE_DAYS_OUT_OF_RANGE');
  const total = sessionPricePaise * daysPerWeek * PACKAGE_WEEKS;
  if (!Number.isSafeInteger(total)) throw new RangeError('PACKAGE_TOTAL_OVERFLOW');
  return total;
}

export function rangeStartMinutes(
  startMinute: number,
  endMinute: number,
  bufferMinutes = 0,
): number[] {
  const starts: number[] = [];
  for (
    let minute = startMinute;
    minute + SESSION_MINUTES <= endMinute;
    minute += SESSION_MINUTES + bufferMinutes
  )
    starts.push(minute);
  return starts;
}
