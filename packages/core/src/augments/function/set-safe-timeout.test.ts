import {assert} from '@augment-vir/assert';
import {describe, it, itCases} from '@augment-vir/test';
import {type AnyDuration} from '@date-vir/duration';
import {DeferredPromise} from '../promise/deferred-promise.js';
import {maxTimeoutDuration, setSafeTimeout} from './set-safe-timeout.js';

describe(setSafeTimeout.name, () => {
    it('calls the callback after the duration', async () => {
        const deferredPromise = new DeferredPromise<number>();
        const startTime = Date.now();

        setSafeTimeout(
            () => {
                deferredPromise.resolve(Date.now());
            },
            {
                milliseconds: 100,
            },
        );

        assert.isAbove((await deferredPromise.promise) - startTime, 90 /* small buffer */);
    });

    it('accepts an async callback', async () => {
        const deferredPromise = new DeferredPromise<string>();

        setSafeTimeout(
            async () => {
                deferredPromise.resolve(await Promise.resolve('async result'));
            },
            {
                milliseconds: 0,
            },
        );

        assert.strictEquals(await deferredPromise.promise, 'async result');
    });

    it('returns an id that clears the timeout', async () => {
        const deferredPromise = new DeferredPromise<string>();

        clearTimeout(
            setSafeTimeout(
                () => {
                    deferredPromise.resolve('cleared timeout');
                },
                {
                    milliseconds: 10,
                },
            ),
        );
        setSafeTimeout(
            () => {
                deferredPromise.resolve('later timeout');
            },
            {
                milliseconds: 100,
            },
        );

        assert.strictEquals(await deferredPromise.promise, 'later timeout');
    });

    function testTimeoutBounds(duration: Readonly<AnyDuration>) {
        clearTimeout(setSafeTimeout(() => {}, duration));
    }

    itCases(testTimeoutBounds, [
        {
            it: 'accepts a zero duration',
            input: {
                milliseconds: 0,
            },
            throws: undefined,
        },
        {
            it: 'accepts the max duration',
            input: maxTimeoutDuration,
            throws: undefined,
        },
        {
            it: 'rejects a duration past the max',
            input: {
                milliseconds: maxTimeoutDuration.milliseconds + 1,
            },
            throws: {
                matchMessage: 'Timeout must be between 0 and',
                matchConstructor: RangeError,
            },
        },
        {
            it: 'rejects a duration past the max in other units',
            input: {
                days: 30,
            },
            throws: {
                matchMessage: 'but got 2592000000 milliseconds',
            },
        },
        {
            it: 'rejects a negative duration',
            input: {
                milliseconds: -1,
            },
            throws: {
                matchMessage: 'but got -1 milliseconds',
            },
        },
        {
            it: 'rejects an infinite duration',
            input: {
                seconds: Infinity,
            },
            throws: {
                matchMessage: 'but got Infinity milliseconds',
            },
        },
    ]);
});
