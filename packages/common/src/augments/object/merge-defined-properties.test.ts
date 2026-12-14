import {assert} from '@augment-vir/assert';
import {describe, it, itCases} from '@augment-vir/test';
import {copyThroughJson} from '../json/copy-through-json.js';
import {mergeDefinedProperties} from './merge-defined-properties.js';

describe(mergeDefinedProperties.name, () => {
    it('merges objects', () => {
        const original = {
            a: 'b',
            c: 'd',
            e: 'f',
        };
        const originalCopy = copyThroughJson(original);

        const result = mergeDefinedProperties(
            original,
            {
                a: undefined,
            },
            {
                c: 'q',
            },
        );
        assert.deepEquals(result, {
            a: 'b',
            c: 'q',
            e: 'f',
        });

        assert.deepEquals(original, originalCopy, 'should not have mutated the original object');
    });
    itCases(mergeDefinedProperties, [
        {
            it: 'handles undefined',
            inputs: [
                {
                    a: 'b',
                },
                undefined,
            ],
            expect: {
                a: 'b',
            },
        },
    ]);
    it('keeps a JSON-parsed __proto__ key as an own property', () => {
        const result = mergeDefinedProperties(
            {},
            JSON.parse('{"__proto__": {"isAdmin": true}, "a": 1}'),
        );

        assert.deepEquals(Reflect.ownKeys(result), [
            '__proto__',
            'a',
        ]);
        assert.strictEquals(Object.getPrototypeOf(result), Object.prototype);
    });
});
