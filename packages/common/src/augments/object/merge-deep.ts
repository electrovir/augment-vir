import {check} from '@augment-vir/assert';
import {setOwnValue, type PartialDeep} from '@augment-vir/core';
import {getOrSetFromMap} from './get-or-set.js';

/**
 * Accepts multiple objects and merges their key-value pairs recursively. Any values set to
 * undefined will be removed.
 *
 * Note that order matters! Each input object will overwrite the properties of the previous objects.
 *
 * @category Object : Merge
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export function mergeDeep<const T extends object>(
    ...inputs: (
        | Readonly<T>
        | Readonly<PartialDeep<NoInfer<T>, {recurseIntoArrays: true}>>
        | Readonly<Partial<NoInfer<T>>>
    )[]
): T {
    if (!check.isLengthAtLeast(inputs, 1)) {
        // nothing to merge if no inputs
        return {} as T;
    } else if (inputs.length === 1) {
        // nothing to merge if only one input
        return inputs[0] as T;
    }

    let result: any = undefined;

    const mergeProps = new Map<PropertyKey, any[]>();

    inputs.forEach((individualInput) => {
        if (!check.isObject(individualInput)) {
            /** If not an object, we can't merge. So overwrite instead. */
            result = individualInput;
            return;
        } else if (!check.isObject(result)) {
            /** If result isn't an object then we need to make it into one. */
            result = {
                ...individualInput,
            };
        }

        Object.entries(individualInput).forEach(
            ([
                key,
                value,
            ]) => {
                getOrSetFromMap(mergeProps, key, () => []).push(value);
            },
        );
    });

    if (check.isObject(result)) {
        mergeProps.forEach((mergeValues, key) => {
            const newValue = mergeDeep(...mergeValues) as unknown;
            if (newValue === undefined) {
                delete result[key];
            } else {
                setOwnValue(result, key, newValue);
            }
        });
    }

    return result as T;
}
