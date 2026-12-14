import {check} from '@augment-vir/assert';
import {ensureError, setOwnValue, type AnyObject, type MaybePromise} from '@augment-vir/core';

export function getOrSetFromMap<MapKey extends object, MapValue>(
    map: WeakMap<MapKey, MapValue>,
    key: MapKey,
    createCallback: () => NoInfer<MapValue>,
): MapValue;
export function getOrSetFromMap<MapKey, MapValue>(
    map: Map<MapKey, MapValue>,
    key: MapKey,
    createCallback: () => NoInfer<MapValue>,
): MapValue;

export function getOrSetFromMap<MapKey extends object, MapValue>(
    map: WeakMap<MapKey, MapValue>,
    key: MapKey,
    createCallback: () => Promise<NoInfer<MapValue>>,
): Promise<MapValue>;
export function getOrSetFromMap<MapKey, MapValue>(
    map: Map<MapKey, MapValue>,
    key: MapKey,
    createCallback: () => Promise<NoInfer<MapValue>>,
): Promise<MapValue>;

export function getOrSetFromMap<MapKey extends object, MapValue>(
    map: WeakMap<MapKey, MapValue>,
    key: MapKey,
    createCallback: () => MaybePromise<NoInfer<MapValue>>,
): MaybePromise<MapValue>;
export function getOrSetFromMap<MapKey, MapValue>(
    map: Map<MapKey, MapValue>,
    key: MapKey,
    createCallback: () => MaybePromise<NoInfer<MapValue>>,
): MaybePromise<MapValue>;

/**
 * Given an map, tries to get the given key in that map. If the key is not in that map, then the
 * given `createCallback` is used to create a new value which is then stored in the given map and
 * returned. Automatically handles an async `createCallback`.
 *
 * @category Object
 * @category Package : @augment-vir/common
 * @example
 *
 * ```ts
 * // instead of doing this
 * if (!myMap.get(myKey)) {
 *     myMap.set(myKey, {});
 * }
 * myMap.get(myKey)![nextKey] = 'some value';
 *
 * // do this
 * getOrSetInObject(myMap, myKey, () => {
 *     return {};
 * });
 * ```
 *
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export function getOrSetFromMap<MapKey, MapValue>(
    map: Map<MapKey, MapValue> | WeakMap<MapKey & object, MapValue>,
    key: MapKey,
    createCallback: () => MaybePromise<NoInfer<MapValue>>,
): MaybePromise<MapValue> {
    const mapKey = key as any;

    if (map.has(mapKey)) {
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        return map.get(mapKey)!;
    } else {
        const createdValue = createCallback();
        if (check.isPromise(createdValue)) {
            return new Promise<MapValue>(async (resolve, reject) => {
                try {
                    const awaitedValue = await createdValue;
                    map.set(mapKey, awaitedValue);
                    resolve(awaitedValue);
                } catch (error) {
                    reject(ensureError(error));
                }
            });
        } else {
            map.set(mapKey, createdValue);

            return createdValue;
        }
    }
}

export function getOrSet<OriginalObject extends AnyObject, Key extends keyof OriginalObject>(
    originalObject: OriginalObject,
    key: Key,
    createCallback: () => NoInfer<OriginalObject[Key]>,
): Required<OriginalObject>[Key];
export function getOrSet<OriginalObject extends AnyObject, Key extends keyof OriginalObject>(
    originalObject: OriginalObject,
    key: Key,
    createCallback: () => Promise<NoInfer<OriginalObject[Key]>>,
): Promise<Required<OriginalObject>[Key]>;
export function getOrSet<OriginalObject extends AnyObject, Key extends keyof OriginalObject>(
    originalObject: OriginalObject,
    key: Key,
    createCallback: () => MaybePromise<NoInfer<OriginalObject[Key]>>,
): MaybePromise<Required<OriginalObject>[Key]>;
/**
 * Given an object, tries to get the given key in that object. If the key is not in that object,
 * then the given `createCallback` is used to create a new value which is then stored in the given
 * object and returned. Automatically handles an async `createCallback`.
 *
 * Only own keys count as already set, so inherited members (such as `toString`, or a class's
 * getters and methods) are replaced by the created value. Meant for plain data objects.
 *
 * @category Object
 * @category Package : @augment-vir/common
 * @example
 *
 * ```ts
 * // instead of doing this
 * if (!myObject[myKey]) {
 *     myObject[myKey] = {};
 * }
 * myObject[myKey]![nextKey] = 'some value';
 *
 * // do this
 * getOrSetInObject(myObject, myKey, () => {
 *     return {};
 * });
 * ```
 *
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export function getOrSet<OriginalObject extends AnyObject, Key extends keyof OriginalObject>(
    originalObject: OriginalObject,
    key: Key,
    createCallback: () => MaybePromise<NoInfer<OriginalObject[Key]>>,
): MaybePromise<Required<OriginalObject>[Key]> {
    if (Object.hasOwn(originalObject, key)) {
        return originalObject[key];
    } else {
        const createdValue = createCallback();
        if (check.isPromise(createdValue)) {
            return new Promise<OriginalObject[Key]>(async (resolve, reject) => {
                try {
                    const awaitedValue = await createdValue;
                    setOwnValue(originalObject, key, awaitedValue);
                    resolve(awaitedValue);
                } catch (error) {
                    reject(ensureError(error));
                }
            });
        } else {
            /** Assigning directly is faster than always calling `setOwnValue`. */
            if (key === '__proto__') {
                setOwnValue(originalObject, key, createdValue);
            } else {
                originalObject[key] = createdValue;
            }

            return createdValue;
        }
    }
}
