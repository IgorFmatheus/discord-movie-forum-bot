import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  type ContainerBuilder,
} from 'discord.js';

export type ButtonRow = ActionRowBuilder<ButtonBuilder>;

/** A "Components V2" message (text displays, sections with images, containers). */
export interface ComponentsV2Message {
  flags: MessageFlags.IsComponentsV2;
  components: (ContainerBuilder | TextDisplayBuilder | ButtonRow)[];
}

/** Small helpers to build Discord components. */
export class UI {
  static readonly V2 = MessageFlags.IsComponentsV2;

  static text(content: string): TextDisplayBuilder {
    return new TextDisplayBuilder().setContent(content);
  }

  static separator(): SeparatorBuilder {
    return new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small);
  }

  static button(customId: string, label: string, style: ButtonStyle = ButtonStyle.Secondary, emoji?: string): ButtonBuilder {
    const button = new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(style);
    return emoji ? button.setEmoji(emoji) : button;
  }

  static link(url: string, label: string, emoji?: string): ButtonBuilder {
    const button = new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel(label);
    return emoji ? button.setEmoji(emoji) : button;
  }

  static row(...buttons: ButtonBuilder[]): ButtonRow {
    return new ActionRowBuilder<ButtonBuilder>().addComponents(buttons);
  }

  /** Text-only V2 message (to reply on messages that already use V2). */
  static textMessage(content: string): ComponentsV2Message {
    return { flags: UI.V2, components: [UI.text(content)] };
  }
}
