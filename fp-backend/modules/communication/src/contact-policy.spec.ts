import { describe, expect, it } from 'vitest';
import { evaluateContactPolicy } from './contact-policy';

describe('deterministic contact policy', () => {
  it('allows ordinary coaching text', () =>
    expect(evaluateContactPolicy('Keep two reps in reserve today')).toEqual({ allowed: true }));
  it('blocks phone sharing without AI', () =>
    expect(evaluateContactPolicy('Call me at +91 98765 43210')).toMatchObject({ allowed: false }));
  it('blocks external links without AI', () =>
    expect(evaluateContactPolicy('Open https://example.com')).toMatchObject({ allowed: false }));
});
