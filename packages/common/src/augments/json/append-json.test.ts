import {assert} from '@augment-vir/assert';
import {describe, it, itCases} from '@augment-vir/test';
import {appendJson} from './append-json.js';

describe(appendJson.name, () => {
    it('keeps a JSON-parsed __proto__ key as an own property', () => {
        const result = appendJson(
            {
                b: 2,
            },
            JSON.parse('{"__proto__": {"isAdmin": true}, "a": 1}'),
        );

        assert.deepEquals(Reflect.ownKeys(result), [
            'b',
            '__proto__',
            'a',
        ]);
        assert.strictEquals(Object.getPrototypeOf(result), Object.prototype);
    });
    it('keeps a JSON-parsed __proto__ key in the first entry as an own property', () => {
        const result = appendJson(JSON.parse('{"__proto__": {"isAdmin": true}, "a": 1}'), {
            b: 2,
        });

        assert.deepEquals(Reflect.ownKeys(result), [
            '__proto__',
            'a',
            'b',
        ]);
        assert.strictEquals(Object.getPrototypeOf(result), Object.prototype);
    });

    itCases(appendJson, [
        {
            it: 'converts first raw string into an array',
            inputs: [
                'a',
                ['b'],
            ],
            expect: [
                'a',
                'b',
            ],
        },
        {
            it: 'falls back to empty object without inputs',
            inputs: [],
            expect: {},
        },
        {
            it: 'appends subsequent raw strings into an array',
            inputs: [
                'a',
                'b',
            ],
            expect: [
                'a',
                'b',
            ],
        },
        {
            it: 'appends an object into an array',
            inputs: [
                'a',
                {
                    a: 'b',
                },
            ],
            expect: [
                'a',
                {
                    a: 'b',
                },
            ],
        },
        {
            it: 'appends a string into an object',
            inputs: [
                {
                    a: 'b',
                },
                'a',
            ],
            expect: {
                a: 'b',
                '0': 'a',
            },
        },
    ]);
});
