import { describe, expect, it } from 'vitest';
import { readServerConfig } from './serverConfig';

describe('readServerConfig', () => {
  it('needs no settings at all', () => {
    expect(readServerConfig({})).toMatchObject({ port: 2567, matchSeconds: undefined });
  });

  it('takes settings from the environment, where empty means not set', () => {
    expect(readServerConfig({ PORT: '80', MAX_ROOMS: '' })).toMatchObject({
      port: 80,
      maxRooms: 20,
    });
  });

  it('refuses a setting that makes no sense', () => {
    expect(() => readServerConfig({ MAX_ROOMS: 'many' })).toThrow('MAX_ROOMS');
  });

  it('refuses an admin without a real email and a mail server without a sender', () => {
    expect(() => readServerConfig({ ADMIN_EMAIL: 'szef' })).toThrow('ADMIN_EMAIL');
    expect(() => readServerConfig({ SMTP_URL: 'smtp://localhost' })).toThrow('MAIL_FROM');
  });
});
