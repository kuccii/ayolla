import { describe, it, expect } from 'vitest';
import { fmtDuration, initials, STATUS_STYLES, STAGE_STYLES, CAMPAIGN_STATUS_STYLES, TASK_STYLES, INTERACTION_STATUS_STYLES } from './format';

describe('fmtDuration', () => {
  it('formats seconds to minutes and seconds', () => {
    expect(fmtDuration(125)).toBe('2m 05s');
    expect(fmtDuration(60)).toBe('1m 00s');
    expect(fmtDuration(0)).toBe('0m 00s');
    expect(fmtDuration(59)).toBe('0m 59s');
  });

  it('returns dash for null/undefined', () => {
    expect(fmtDuration(null)).toBe('—');
    expect(fmtDuration(undefined)).toBe('—');
  });

  it('handles large durations', () => {
    expect(fmtDuration(3661)).toBe('61m 01s');
  });
});

describe('initials', () => {
  it('returns first two initials', () => {
    expect(initials('John Doe')).toBe('JD');
    expect(initials('Alice Bob Charlie')).toBe('AB');
  });

  it('handles single name', () => {
    expect(initials('John')).toBe('J');
  });

  it('handles empty string', () => {
    expect(initials('')).toBe('');
    expect(initials()).toBe('');
  });
});

describe('style constants', () => {
  it('STATUS_STYLES has required keys', () => {
    expect(STATUS_STYLES).toHaveProperty('prospect');
    expect(STATUS_STYLES).toHaveProperty('active');
    expect(STATUS_STYLES).toHaveProperty('paused');
    expect(STATUS_STYLES).toHaveProperty('churned');
  });

  it('all style values contain Tailwind classes', () => {
    const allStyles = [STATUS_STYLES, STAGE_STYLES, CAMPAIGN_STATUS_STYLES, TASK_STYLES, INTERACTION_STATUS_STYLES];
    for (const styles of allStyles) {
      for (const [key, value] of Object.entries(styles)) {
        expect(value).toContain('bg-');
        expect(value).toContain('text-');
      }
    }
  });
});
