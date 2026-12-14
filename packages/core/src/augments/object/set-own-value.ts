import {type AnyObject} from './generic-object-type.js';

/**
 * Same as `object[key] = value` except that a `__proto__` key (as created by `JSON.parse`) is set
 * as an own property instead of replacing the object's prototype.
 *
 * @category Object
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export function setOwnValue(object: AnyObject, key: PropertyKey, value: unknown) {
    /**
     * Only `__proto__` gets `Object.defineProperty`: it is much slower than plain assignment, and
     * `__proto__` is the only setter on `Object.prototype`.
     */
    if (key === '__proto__') {
        Object.defineProperty(object, key, {
            value,
            enumerable: true,
            writable: true,
            configurable: true,
        });
    } else {
        object[key] = value;
    }
}
