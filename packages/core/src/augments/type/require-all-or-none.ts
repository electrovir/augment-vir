import {type If, type IfNotAnyOrNever} from './conditional-type.js';
import {type IsAny, type IsNever} from './type-checks.js';

type RequireAllOrNoneHelper<ObjectType, KeysType extends keyof ObjectType> = (
    | Required<Pick<ObjectType, KeysType>>
    | Partial<Record<KeysType, never>>
) &
    Omit<ObjectType, KeysType>;

/**
 * Create a type that requires all of the given keys or none of the given keys, while keeping the
 * remaining keys as is.
 *
 * Copied from the `RequireAllOrNone` type in `type-fest` v5.10 so that this package's public types
 * do not depend on `type-fest` (see the note in `type-checks.ts`).
 *
 * @category Object
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export type RequireAllOrNone<
    ObjectType,
    KeysType extends keyof ObjectType = keyof ObjectType,
> = IfNotAnyOrNever<
    ObjectType,
    If<
        IsNever<KeysType>,
        ObjectType,
        RequireAllOrNoneHelper<ObjectType, If<IsAny<KeysType>, keyof ObjectType, KeysType>>
    >
>;
