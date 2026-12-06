import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PermissionFlagsBits } from 'discord.js';
import { AccessPolicy, type MemberLike } from '../src/services/AccessPolicy.js';

function member(roles: string[], admin = false): MemberLike {
  return {
    roles: { cache: { has: (id: string) => roles.includes(id) } },
    permissions: { has: (p) => admin && p === PermissionFlagsBits.ManageGuild },
  };
}

test('AccessPolicy allows everyone when no role is configured', () => {
  assert.ok(AccessPolicy.canUseBot({}, member([])));
});

test('AccessPolicy requires the configured role', () => {
  const settings = { allowedRoleId: 'r1' };
  assert.ok(AccessPolicy.canUseBot(settings, member(['r1'])));
  assert.ok(!AccessPolicy.canUseBot(settings, member(['r2'])));
});

test('AccessPolicy always allows members who can Manage Server', () => {
  assert.ok(AccessPolicy.canUseBot({ allowedRoleId: 'r1' }, member([], true)));
});
