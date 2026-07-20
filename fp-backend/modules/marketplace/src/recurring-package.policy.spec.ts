import { describe, expect, it } from 'vitest';
import {
  packageTotalPaise,
  rangeStartMinutes,
  recurringDate,
  targetSchedule,
  validateSelections,
  validatePackageStart,
} from './recurring-package.policy';
import { toZonedSlot, zonedDateTimeToUtc } from './timezone';

describe('three-week recurring package policy', () => {
  it('expands every working range into all selectable one-hour starts', () => {
    expect(rangeStartMinutes(360, 600)).toEqual([360, 420, 480, 540]);
    expect(rangeStartMinutes(360, 600, 15)).toEqual([360, 435, 510]);
  });

  it('builds the same three weekly times and an integer-paise total', () => {
    const schedule = targetSchedule('2026-07-27', [
      { weekday: 1, start_minute: 420 },
      { weekday: 3, start_minute: 1080 },
      { weekday: 6, start_minute: 600 },
    ]);
    expect(schedule).toHaveLength(9);
    expect(schedule.filter((item) => item.weekday === 1).map((item) => item.date)).toEqual([
      '2026-07-27',
      '2026-08-03',
      '2026-08-10',
    ]);
    expect(packageTotalPaise(149_900, 3)).toBe(1_349_100);
  });

  it('allows Monday-Saturday starts but rejects Sunday, duplicate weekdays, and invalid day counts', () => {
    expect(() => validatePackageStart('2026-07-28')).not.toThrow();
    expect(() => validatePackageStart('2026-08-01')).not.toThrow();
    expect(() => validatePackageStart('2026-08-02')).toThrow('PACKAGE_START_SUNDAY_NOT_ALLOWED');
    expect(() => validateSelections([{ weekday: 1, start_minute: 420 }])).toThrow(
      'PACKAGE_DAYS_OUT_OF_RANGE',
    );
    expect(() =>
      validateSelections([
        { weekday: 1, start_minute: 420 },
        { weekday: 1, start_minute: 480 },
        { weekday: 3, start_minute: 420 },
      ]),
    ).toThrow('PACKAGE_WEEKDAY_DUPLICATE');
  });

  it('builds a rolling 21-day window from a Tuesday start date', () => {
    const schedule = targetSchedule('2026-07-28', [
      { weekday: 1, start_minute: 420 },
      { weekday: 3, start_minute: 480 },
      { weekday: 5, start_minute: 540 },
    ]);
    expect(schedule.map((item) => item.date)).toEqual([
      '2026-07-29',
      '2026-07-31',
      '2026-08-03',
      '2026-08-05',
      '2026-08-07',
      '2026-08-10',
      '2026-08-12',
      '2026-08-14',
      '2026-08-17',
    ]);
    expect(
      [0, 1, 2].map((week) => schedule.filter((item) => item.weekIndex === week).length),
    ).toEqual([3, 3, 3]);
    for (const item of schedule) {
      const dayOffset =
        (Date.parse(`${item.date}T00:00:00.000Z`) - Date.parse('2026-07-28T00:00:00.000Z')) /
        86_400_000;
      expect(Math.floor(dayOffset / 7)).toBe(item.weekIndex);
      expect(new Date(`${item.date}T00:00:00.000Z`).getUTCDay()).not.toBe(0);
    }
    expect(
      Array.from({ length: 21 }, (_, day) =>
        new Date(Date.parse('2026-07-28T00:00:00.000Z') + day * 86_400_000).getUTCDay(),
      ).filter((weekday) => weekday === 0),
    ).toHaveLength(3);
    expect(() =>
      targetSchedule('2026-07-28', [
        { weekday: 0, start_minute: 420 },
        { weekday: 3, start_minute: 480 },
        { weekday: 5, start_minute: 540 },
      ]),
    ).toThrow('PACKAGE_TRAINING_DAY_OUT_OF_RANGE');
    expect(recurringDate('2026-07-28', 2, 2)).toBe('2026-08-11');
  });

  it('converts trainer-local schedules to UTC without losing local identity', () => {
    const utc = zonedDateTimeToUtc('2026-07-27', 390, 'Asia/Kolkata');
    expect(utc.toISOString()).toBe('2026-07-27T01:00:00.000Z');
    expect(toZonedSlot(utc, 'Asia/Kolkata')).toEqual({
      date: '2026-07-27',
      weekday: 1,
      startMinute: 390,
    });
  });
});
