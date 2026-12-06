/**
 * Builds and parses button/select `custom_id`s in the format
 * `prefix:action:arg1:arg2`. The prefix tells which command handles the click.
 */
export class CustomId {
  static readonly SEPARATOR = ':';
  static readonly MAX_LENGTH = 100;

  private constructor(
    readonly prefix: string,
    readonly action: string,
    readonly args: readonly string[],
  ) {}

  static build(prefix: string, action: string, ...args: (string | number)[]): string {
    const id = [prefix, action, ...args].join(CustomId.SEPARATOR);
    if (id.length > CustomId.MAX_LENGTH) throw new Error(`custom_id too long: ${id}`);
    return id;
  }

  static parse(customId: string): CustomId {
    const [prefix = '', action = '', ...args] = customId.split(CustomId.SEPARATOR);
    return new CustomId(prefix, action, args);
  }

  arg(index: number): string | undefined {
    return this.args[index];
  }
}
