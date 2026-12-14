import {assert} from '@augment-vir/assert';
import {describe, it} from '@augment-vir/test';
import {setOwnValue} from './set-own-value.js';

describe(setOwnValue.name, () => {
    it('sets a value', () => {
        const object: Record<string, unknown> = {};
        setOwnValue(object, 'a', 1);

        assert.deepEquals(object, {
            a: 1,
        });
    });

    it('sets a __proto__ key as an own property', () => {
        const object: Record<string, unknown> = {};
        setOwnValue(object, '__proto__', {
            isAdmin: true,
        });

        assert.deepEquals(Reflect.ownKeys(object), [
            '__proto__',
        ]);
        assert.strictEquals(Object.getPrototypeOf(object), Object.prototype);
    });
});
