import { describe, it, expect } from 'vitest';
import { db } from './db';

describe('db.entities', () => {
  it('returns adapter for known entities', () => {
    const adapter = db.entities.Company;
    expect(adapter).toBeDefined();
    expect(typeof adapter.list).toBe('function');
    expect(typeof adapter.filter).toBe('function');
    expect(typeof adapter.get).toBe('function');
    expect(typeof adapter.create).toBe('function');
    expect(typeof adapter.update).toBe('function');
    expect(typeof adapter.delete).toBe('function');
  });

  it('throws for unknown entity', () => {
    expect(() => db.entities.UnknownEntity).toThrow('Unknown entity: UnknownEntity');
  });

  it('all known entities have adapters', () => {
    const entities = [
      'Company', 'Lead', 'Campaign', 'Interaction',
      'ClientContact', 'FollowUpTask', 'CompanyGuideline',
      'CompanyDocument', 'SurveyQuestionnaire', 'SurveyQuestion', 'User'
    ];
    for (const name of entities) {
      expect(db.entities[name]).toBeDefined();
    }
  });
});

describe('db.auth', () => {
  it('has all auth methods', () => {
    expect(typeof db.auth.isAuthenticated).toBe('function');
    expect(typeof db.auth.me).toBe('function');
    expect(typeof db.auth.loginViaEmailPassword).toBe('function');
    expect(typeof db.auth.register).toBe('function');
    expect(typeof db.auth.logout).toBe('function');
  });
});

describe('db.integrations', () => {
  it('has Core integrations', () => {
    expect(typeof db.integrations.Core.UploadFile).toBe('function');
    expect(typeof db.integrations.Core.TranscribeAudio).toBe('function');
    expect(typeof db.integrations.Core.SendEmail).toBe('function');
  });
});
