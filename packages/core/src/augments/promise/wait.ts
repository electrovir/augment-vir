import {type AnyDuration, convertDuration} from '@date-vir/duration';
import {setSafeTimeout} from '../function/set-safe-timeout.js';
import {DeferredPromise} from './deferred-promise.js';

/**
 * An async pause for the given duration. A negative duration resolves right away. Rejects when the
 * duration is longer than {@link setSafeTimeout} allows, which includes an infinite duration.
 *
 * @category Promise
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 * @see
 * - {@link waitValue} : return a value after the wait finishes.
 */
export async function wait(duration: Readonly<AnyDuration>): Promise<void> {
    const deferredPromise = new DeferredPromise();

    setSafeTimeout(
        () => {
            deferredPromise.resolve();
        },
        {
            milliseconds: Math.max(
                0,
                convertDuration(duration, {
                    milliseconds: true,
                }).milliseconds,
            ),
        },
    );

    return deferredPromise.promise;
}

/**
 * An async pause for the given duration that then returns the given `value`.
 *
 * @category Promise
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 * @see
 * - {@link wait} : plain wait.
 */
export async function waitValue<Value>(
    duration: Readonly<AnyDuration>,
    value: Value,
): Promise<Value> {
    await wait(duration);

    return value;
}
