import {assert} from '@augment-vir/assert';
import {describe, it} from '@augment-vir/test';
import {wait, waitValue} from './wait.js';

// increase if tests are flaky in other environments, like GitHub Actions (which is typically slow)
const promiseDelayMs = 500;

describe(wait.name, () => {
    it('creates a promise which takes time to resolve.', async () => {
        const startTime = Date.now();

        await wait({
            milliseconds: promiseDelayMs,
        });

        const endTime = Date.now();

        assert.isAbove(endTime - startTime, promiseDelayMs - 10 /* small buffer */);
    });

    it('resolves instantly when given a negative timeout', async () => {
        const startTime = Date.now();

        await wait({
            milliseconds: -500,
        });

        const endTime = Date.now();

        // use a buffer of 100 ms
        assert.isBelow(endTime - startTime, 100);
    });

    it('rejects when given a timeout of Infinity', async () => {
        await assert.throws(
            wait({
                seconds: Infinity,
            }),
            {
                matchMessage: 'but got Infinity milliseconds',
            },
        );
    });

    it('rejects when given a timeout that is too long', async () => {
        const waitPromise = wait({
            days: 30,
        });

        await assert.throws(waitPromise, {
            matchMessage: 'Timeout must be between',
        });
    });
});

describe(waitValue.name, () => {
    it('returns a value', async () => {
        const value = {};
        assert.strictEquals(
            await waitValue(
                {
                    milliseconds: 1,
                },
                value,
            ),
            value,
        );
    });
});
