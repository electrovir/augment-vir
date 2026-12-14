import {
    type AnyObject,
    type IsAny,
    type IsNever,
    type OptionalKeysOf,
    type Primitive,
    type RequiredKeysOf,
    type UnionToIntersection,
} from '@augment-vir/core';
import {
    type TsRecurse,
    type TsRecursionStart,
    type TsRecursionTracker,
    type TsTooMuchRecursion,
} from '../type/type-recursion.js';

/** All types that won't be recursed into when defining a {@link SelectionSet}. */
type SelectionTypesToPreserve = Primitive | RegExp | Promise<any>;

/**
 * Whether `Key` is an index signature whose values include `Full` itself, or arrays of it, as in
 * `JsonObject`. Recursing through such a key never ends, so {@link SelectionSet} leaves its
 * selection unchecked.
 */
type IsSelfIndexed<Full, Key extends keyof Full> = string extends Key
    ? IsSelfValue<Full, NonNullable<Full[Key]>>
    : number extends Key
      ? IsSelfValue<Full, NonNullable<Full[Key]>>
      : false;

type IsSelfValue<Full, Value> = Full extends Value
    ? true
    : Full extends Extract<Value, ReadonlyArray<any>>[number]
      ? true
      : false;

/**
 * A generic selection set without specific keys. Useful for type parameter baselines.
 *
 * @category Selection
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export type GenericSelectionSet = {
    [Key in PropertyKey]: unknown;
};

type MakeKeysOptional<Full extends AnyObject, T extends AnyObject> =
    IsNever<Extract<OptionalKeysOf<Full>, keyof T>> extends true
        ? /** No optional keys. */
          {[Key in keyof T]: T[Key]}
        : IsNever<Extract<RequiredKeysOf<Full>, keyof T>> extends true
          ? /** Only optional keys. */ {[Key in keyof T]?: T[Key]}
          : /** Optional and required keys. */ {
                [Key in Extract<RequiredKeysOf<Full>, keyof T>]: T[Key];
            } & {[Key in Extract<OptionalKeysOf<Full>, keyof T>]?: T[Key]};

/**
 * Performs a SQL-like nested selection on an object, extracting the selected values. This produces
 * the output type for `selectFrom`.
 *
 * @category Selection
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export type SelectFrom<
    Full extends Readonly<AnyObject>,
    Selection extends SelectionSet<Full>,
    Depth extends TsRecursionTracker = TsRecursionStart,
> = Depth extends TsTooMuchRecursion
    ? ['Error: recursive object depth is too deep.']
    : Full extends ReadonlyArray<infer Element extends any>
      ? (
            | /**
             * TypeScript can't prove on its own that `Selection` fits the element type, because
             * `IsSelfIndexed` makes `SelectionSet` depend on the full object type. Don't narrow it with
             * `Selection extends ... ? ... : never` instead: typedoc runs out of memory converting
             * `PickCollapsedSelection` with that.
             */
            SelectFrom<
                  Extract<Element, AnyObject>,
                  Extract<Selection, SelectionSet<Extract<Element, AnyObject>>>,
                  TsRecurse<Depth>
              >
            | Exclude<Element, AnyObject>
        )[]
      : MakeKeysOptional<
            Full,
            {
                -readonly [Key in keyof Selection as Selection[Key] extends false
                    ? never
                    : Key extends keyof Full
                      ? Key
                      : /** `selectFrom` infers a selection's number keys as strings, like `'0'`. */
                        Key extends `${infer NumberKey extends number}`
                        ? Extract<NumberKey, keyof Full>
                        : never]:
                    | (Selection[Key] extends GenericSelectionSet
                          ? SelectFrom<
                                NonNullable<Extract<Full[Key], AnyObject>>,
                                Selection[Key],
                                TsRecurse<Depth>
                            >
                          : Full[Key])
                    | Exclude<Full[Key], AnyObject>;
            }
        >;

/**
 * Defines a selection set for a given object type. This is used in {@link SelectFrom}.
 *
 * @category Selection
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export type SelectionSet<
    Full extends Readonly<AnyObject>,
    Depth extends TsRecursionTracker = TsRecursionStart,
> =
    IsAny<Full> extends true
        ? any
        : Depth extends TsTooMuchRecursion
          ? boolean
          : Full extends ReadonlyArray<infer FullChild extends AnyObject>
            ? SelectionSet<FullChild, TsRecurse<Depth>>
            : Partial<{
                  [Key in keyof Full]: IsNever<
                      Exclude<Full[Key], SelectionTypesToPreserve>
                  > extends true
                      ? boolean
                      : IsSelfIndexed<Full, Key> extends true
                        ? unknown
                        :
                              | UnionToIntersection<
                                    SelectionSet<NonNullable<Required<Full>[Key]>, TsRecurse<Depth>>
                                >
                              | boolean;
              }>;
