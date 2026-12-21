import {assert} from '@augment-vir/assert';
import {DeferredPromise, wait} from '@augment-vir/core';
import {describe, it, itCases} from '@augment-vir/test';
import {type AnyDuration} from '@date-vir/duration';
import {randomString} from '../random/random-string.js';
import {PromiseTimeoutError, wrapPromiseInTimeout} from './timed-promise.js';

// increase if tests are flaky in other environments, like GitHub Actions (which is typically slow)
const promiseDelay = {
    milliseconds: 500,
};

function wrapNeverSettledPromise(duration: Readonly<AnyDuration>) {
    return wrapPromiseInTimeout(duration, new DeferredPromise<number>().promise);
}

describe(wrapPromiseInTimeout.name, () => {
    it('does not reject a promise when it is resolved in time', async () => {
        const startTime = Date.now();
        const deferredPromiseWrapper = new DeferredPromise<number>();
        const promiseWithTimeout = wrapPromiseInTimeout(
            promiseDelay,
            deferredPromiseWrapper.promise,
        );

        const resolutionValue: number = Math.random();

        deferredPromiseWrapper.resolve(resolutionValue);

        assert.strictEquals(await promiseWithTimeout, resolutionValue);
        const endTime = Date.now();
        assert.isBelow(endTime - startTime, promiseDelay.milliseconds);
    });

    it('rejects when the promise is not resolved in time', async () => {
        const startTime = Date.now();
        const deferredPromiseWrapper = new DeferredPromise<number>();
        const promiseWithTimeout = wrapPromiseInTimeout(
            promiseDelay,
            deferredPromiseWrapper.promise,
        );

        await assert.throws(() => promiseWithTimeout, {
            matchConstructor: PromiseTimeoutError,
        });
        let timeoutError;
        try {
            await promiseWithTimeout;
        } catch (internalError) {
            timeoutError = internalError;
        }

        assert.instanceOf(timeoutError, PromiseTimeoutError);
        assert.strictEquals(
            timeoutError.message,
            `Promised timed out after ${promiseDelay.milliseconds} ms.`,
        );
        const endTime = Date.now();
        assert.isAbove(
            endTime - startTime,
            promiseDelay.milliseconds -
                // small buffer
                10,
        );
    });

    itCases(wrapNeverSettledPromise, [
        {
            it: 'rejects when the duration is too long',
            input: {
                days: 30,
            },
            throws: {
                matchMessage: 'Timeout must be between',
            },
        },
        {
            it: 'rejects when the duration is infinite',
            input: {
                seconds: Infinity,
            },
            throws: {
                matchMessage: 'but got Infinity milliseconds',
            },
        },
        {
            it: 'rejects when the duration is negative',
            input: {
                milliseconds: -1,
            },
            throws: {
                matchMessage: 'but got -1 milliseconds',
            },
        },
    ]);

    it('handles the rejection of a promise whose duration is too long', async () => {
        const deferredPromiseWrapper = new DeferredPromise<number>();

        await assert.throws(
            wrapPromiseInTimeout(
                {
                    days: 30,
                },
                deferredPromiseWrapper.promise,
            ),
            {
                matchMessage: 'Timeout must be between',
            },
        );

        /** The Node.js test runner fails this test if this rejection goes unhandled. */
        deferredPromiseWrapper.reject(new Error('rejected after the timeout failed'));
        await wait({
            milliseconds: 10,
        });
    });

    it('rejects if the given promise rejects', async () => {
        const testErrorMessage = randomString();

        await assert.throws(
            wrapPromiseInTimeout(promiseDelay, Promise.reject(new Error(testErrorMessage))),
            {
                matchMessage: testErrorMessage,
            },
        );
    });
});
