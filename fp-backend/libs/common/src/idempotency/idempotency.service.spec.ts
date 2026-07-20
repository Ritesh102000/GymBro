import { describe, expect, it } from 'vitest';
import { requestHash } from './idempotency.service';

describe('requestHash', () => {
  it('is stable across object key ordering', () => {
    expect(requestHash({ b: 2, a: { d: 4, c: 3 } })).toBe(requestHash({ a: { c: 3, d: 4 }, b: 2 }));
  });

  it('changes when a mutation payload changes', () => {
    expect(requestHash({ amount_paise: 100 })).not.toBe(requestHash({ amount_paise: 101 }));
  });
});
