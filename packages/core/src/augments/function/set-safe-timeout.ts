import {type AnyDuration, convertDuration} from '@date-vir/duration';
import {type MaybePromise} from '../promise/maybe-promise.js';

/**
 * The longest delay that `setTimeout` waits for. A longer delay does not wait longer: its callback
 * fires at the wrong time.
 *
 * @category Function
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export const maxTimeoutDuration = {
    milliseconds: 2 ** 31 - 1,
} as const satisfies AnyDuration;

/**
 * Same as `setTimeout` but takes a duration and throws when that duration is negative or longer
 * than {@link maxTimeoutDuration}. `setTimeout` accepts both and fires the callback at the wrong
 * time.
 *
 * @category Function
 * @category Package : @augment-vir/common
 * @example
 *
 * ```ts
 * import {setSafeTimeout} from '@augment-vir/common';
 *
 * const timeoutId = setSafeTimeout(
 *     () => {
 *         console.info('done');
 *     },
 *     {
 *         seconds: 5,
 *     },
 * );
 * clearTimeout(timeoutId);
 *
 * // throws an error
 * setSafeTimeout(() => {}, {
 *     days: 30,
 * });
 * ```
 *
 * @throws `RangeError` When the duration is negative or longer than {@link maxTimeoutDuration}.
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export function setSafeTimeout(
    callback: () => MaybePromise<void>,
    duration: Readonly<AnyDuration>,
    /**
     * Annotated so that this stays the timer id type of whichever runtime's types the consumer
     * uses. The inferred type is always the Node.js one.
     */
): ReturnType<typeof setTimeout> {
    const {milliseconds} = convertDuration(duration, {
        milliseconds: true,
    });

    if (milliseconds < 0 || milliseconds > maxTimeoutDuration.milliseconds) {
        throw new RangeError(
            `Timeout must be between 0 and ${maxTimeoutDuration.milliseconds} milliseconds but got ${milliseconds} milliseconds.`,
        );
    }

    return setTimeout(callback, milliseconds);
}
