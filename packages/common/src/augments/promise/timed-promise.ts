import {check} from '@augment-vir/assert';
import {ensureError, setSafeTimeout, type MaybePromise} from '@augment-vir/core';
import {convertDuration, type AnyDuration} from '@date-vir/duration';

/**
 * An error thrown by {@link wrapPromiseInTimeout} when the timeout is reached.
 *
 * @category Promise
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export class PromiseTimeoutError extends Error {
    public override readonly name = 'PromiseTimeoutError';

    constructor(
        public readonly duration: AnyDuration,
        failureMessage?: string | undefined,
    ) {
        super(
            [
                failureMessage,
                `Promised timed out after ${
                    convertDuration(duration, {
                        milliseconds: true,
                    }).milliseconds
                } ms.`,
            ]
                .filter(check.isTruthy)
                .join(': '),
        );
    }
}

/**
 * Wraps an already-created Promise in a timeout, causing a rejection if the original Promise isn't
 * resolved by then. Also rejects when given a duration that {@link setSafeTimeout} does not accept,
 * which includes an infinite duration.
 *
 * @category Promise
 * @category Package : @augment-vir/common
 * @package [`@augment-vir/common`](https://www.npmjs.com/package/@augment-vir/common)
 */
export function wrapPromiseInTimeout<T>(
    duration: Readonly<AnyDuration>,
    originalPromise: MaybePromise<T>,
    failureMessage?: string | undefined,
): Promise<T> {
    /**
     * Without this, a rejection of `originalPromise` goes unhandled when the timeout below cannot
     * be set, because `originalPromise` is then never awaited.
     */
    Promise.resolve(originalPromise).catch(() => undefined);

    return new Promise<T>(async (resolve, reject) => {
        try {
            const timeoutId = setSafeTimeout(() => {
                reject(new PromiseTimeoutError(duration, failureMessage));
            }, duration);
            try {
                resolve(await originalPromise);
            } finally {
                clearTimeout(timeoutId);
            }
        } catch (error) {
            reject(ensureError(error));
        }
    });
}
