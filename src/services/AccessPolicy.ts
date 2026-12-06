import { PermissionFlagsBits, type GuildMember, type PermissionResolvable } from 'discord.js';
import type { GuildSettings } from '../types/guild.js';

/** The parts of a member the policy needs (a GuildMember fits). */
export interface MemberLike {
  readonly roles: { readonly cache: { has(roleId: string): boolean } };
  readonly permissions: { has(permission: PermissionResolvable): boolean };
}

/** Decides who may use the bot in a guild. */
export class AccessPolicy {
  /**
   * Allowed when no role is configured, when the member has the configured role,
   * or when the member can Manage Server (so admins never lock themselves out).
   */
  static canUseBot(settings: GuildSettings, member: MemberLike | GuildMember): boolean {
    const roleId = settings.allowedRoleId;
    if (!roleId) return true;
    return member.roles.cache.has(roleId) || member.permissions.has(PermissionFlagsBits.ManageGuild);
  }
}
