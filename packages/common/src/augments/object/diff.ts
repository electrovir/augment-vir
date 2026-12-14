import {check} from '@augment-vir/assert';
import {getObjectTypedKeys, setOwnValue, type PartialDeep} from '@augment-vir/core';

/**
 * Extract all nested object keys and values that are different between the two given objects.
 *
 * @category Object
 * @category Package : @augment-vir/common
 * @returns An empty tuple if the values are equal. Otherwise, the first tuple entry contains the
 *   changes in the first value, second entry contains the changes in the second value.
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export function diffObjects<
    T0 extends Readonly<Record<PropertyKey, unknown>>,
    T1 extends Readonly<Record<PropertyKey, unknown>>,
>(
    object0: T0,
    object1: T1,
):
    | [
          PartialDeep<T0>,
          PartialDeep<T1>,
      ]
    | [] {
    const diffOutput: [
        Record<PropertyKey, unknown>,
        Record<PropertyKey, unknown>,
    ] = [
        {},
        {},
    ];

    /** Positional parameters avoid allocating a params object for every key. */
    // eslint-disable-next-line @virmator/prefer-params-object
    function addDiff(objectKey: PropertyKey, isIn0: boolean, isIn1: boolean) {
        const valueDiff = diffValues(
            isIn0 ? object0[objectKey] : undefined,
            isIn1 ? object1[objectKey] : undefined,
        );

        if (!valueDiff.length) {
            return;
        }

        /** Assigning directly is faster than always calling `setOwnValue`. */
        if (objectKey === '__proto__') {
            if (isIn0) {
                setOwnValue(diffOutput[0], objectKey, valueDiff[0]);
            }
            if (isIn1) {
                setOwnValue(diffOutput[1], objectKey, valueDiff[1]);
            }
        } else {
            if (isIn0) {
                diffOutput[0][objectKey] = valueDiff[0];
            }
            if (isIn1) {
                diffOutput[1][objectKey] = valueDiff[1];
            }
        }
    }

    /**
     * Deleting each of `object0`'s keys from this set tells whether `object1` owns it, faster than
     * calling `Object.hasOwn` on both objects, and leaves behind only the keys `object0` lacks.
     */
    const remainingKeys1 = new Set<PropertyKey>(getObjectTypedKeys(object1));
    getObjectTypedKeys(object0).forEach((objectKey) => {
        addDiff(objectKey, true, remainingKeys1.delete(objectKey));
    });
    remainingKeys1.forEach((objectKey) => {
        addDiff(objectKey, false, true);
    });

    if (Object.keys(diffOutput[0]).length || Object.keys(diffOutput[1]).length) {
        return diffOutput as [
            PartialDeep<T0>,
            PartialDeep<T1>,
        ];
    } else {
        return [];
    }
}

/**
 * Extract all entries in the given arrays that are not equal.
 *
 * @category Object
 * @category Package : @augment-vir/common
 * @returns An empty tuple if the values are equal. Otherwise, the first tuple entry contains the
 *   changes in the first value, second entry contains the changes in the second value.
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export function diffArrays<T0, T1>(
    array0: ReadonlyArray<T0>,
    array1: ReadonlyArray<T1>,
):
    | [
          Array<T0>,
          Array<T1>,
      ]
    | [] {
    const allArrayIndexes: ReadonlyArray<number> = Array.from(
        new Set(
            [
                ...Object.keys(array0),
                ...Object.keys(array1),
            ].map((index) => Number(index)),
        ),
    ).sort();

    const diffArrays = allArrayIndexes.reduce(
        (accum, arrayIndex) => {
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            const value0 = array0[arrayIndex]!;
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            const value1 = array1[arrayIndex]!;

            const diffOutput = diffValues(value0, value1);

            if (diffOutput.length) {
                if (arrayIndex in array0) {
                    accum[0].push(diffOutput[0]);
                }
                if (arrayIndex in array1) {
                    accum[1].push(diffOutput[1]);
                }
            }

            return accum;
        },
        [
            [],
            [],
        ] as [
            Array<T0>,
            Array<T1>,
        ],
    );

    if (diffArrays[0].length || diffArrays[1].length) {
        return diffArrays;
    } else {
        return [];
    }
}

/**
 * Callback for checking equality between two values that can be of different types.
 *
 * @category Object
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export type AreEqualCallback<T0, T1> = (value0: T0, value1: T1) => boolean;

/**
 * Simple diff check that is useful simply to return the same format as the other diff functions.
 *
 * @category Object
 * @category Package : @augment-vir/common
 * @returns An empty tuple if the values are equal. Otherwise, the first tuple entry contains the
 *   changes in the first value, second entry contains the changes in the second value.
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export function diffBasic<T0, T1>(
    value0: T0,
    value1: T1,
    /** A custom equality checker. Defaults to a strict equality check (`===`). */
    areEqual: AreEqualCallback<T0, T1> = (value0, value1) => {
        return (value0 as unknown) === (value1 as unknown);
    },
):
    | [
          T0,
          T1,
      ]
    | [] {
    if (areEqual(value0, value1)) {
        return [];
    } else {
        return [
            value0,
            value1,
        ];
    }
}

const orderedValueDiffs: ReadonlyArray<
    (
        value0: unknown,
        value1: unknown,
    ) =>
        | undefined
        | []
        | [
              unknown,
              unknown,
          ]
> = [
    (value0, value1) => {
        if (!check.isArray(value0) || !check.isArray(value1)) {
            return undefined;
        }
        return diffArrays(value0, value1);
    },
    (value0, value1) => {
        if (!check.instanceOf(value0, RegExp) || !check.instanceOf(value1, RegExp)) {
            return undefined;
        }
        /** Special case RegExps because they should be checked for equality as strings. */
        return diffBasic(value0, value1, (a, b) => String(a) === String(b));
    },
    (value0, value1) => {
        if (!check.isObject(value0) || !check.isObject(value1)) {
            return undefined;
        }
        return diffObjects(value0, value1);
    },
];

/**
 * Diff any values. For diffing objects, use `diffObjects` to get better types.
 *
 * @category Object
 * @category Package : @augment-vir/common
 * @returns An empty tuple if the values are equal. Otherwise, the first tuple entry contains the
 *   changes in the first value, second entry contains the changes in the second value.
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export function diffValues<T0, T1>(
    value0: T0,
    value1: T1,
):
    | [
          T0,
          T1,
      ]
    | [] {
    let diffOutput = undefined as
        | []
        | [
              unknown,
              unknown,
          ]
        | undefined;
    orderedValueDiffs.some((differ) => {
        diffOutput = differ(value0, value1);
        return !!diffOutput;
    });

    if (diffOutput) {
        return diffOutput as
            | [
                  T0,
                  T1,
              ]
            | [];
    }

    /** Fallback to the basic diff. */
    return diffBasic(value0, value1);
}
