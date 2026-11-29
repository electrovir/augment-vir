/**
 * Sets `T` as partial if `ShouldBePartial` is `true`. Otherwise, `T` is left alone.
 *
 * @category Type
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export type MakePartial<
    T extends object,
    ShouldBePartial extends boolean,
> = ShouldBePartial extends true ? Partial<T> : T;

/**
 * `true` when `Key` is made only of index keys (like `string`, `number`, `symbol`, or
 * ``prefix-${string}``) rather than literal keys. For index keys, `Partial` makes no difference to
 * a `Record`, since no specific key is ever required.
 *
 * @category Type
 * @category Package : @augment-vir/common
 * @example
 *
 * ```ts
 * import {type IsIndexKey} from '@augment-vir/common';
 *
 * type A = IsIndexKey<string>; // true
 * type B = IsIndexKey<`prefix-${string}`>; // true
 * type C = IsIndexKey<'a' | 'b'>; // false
 * ```
 *
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export type IsIndexKey<Key extends PropertyKey> = [Key] extends [never]
    ? false
    : Partial<Record<Key, unknown>> extends Record<Key, unknown>
      ? true
      : false;
