/** Channels configured per guild via /setup. */
export interface GuildSettings {
  /** Forum where movie threads are created (required for /movie). */
  forumChannelId?: string;
  /** Chat where new movies are announced. */
  movieChannelId?: string;
  /** Admin log chat. */
  logChannelId?: string;
}

export type GuildSettingKey = keyof GuildSettings;

/** Record of a movie already published in the forum. */
export interface PostRecord {
  threadId: string;
  title: string;
  year: string | null;
  createdBy: string;
  createdAt: string;
}
