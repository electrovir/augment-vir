import {assert} from '@augment-vir/assert';
import {describe, it} from '@augment-vir/test';
import {type IsIndexKey, type MakePartial} from './partial.js';

describe('MakePartial', () => {
    it('sets as partial', () => {
        assert.tsType<MakePartial<{a: string}, true>>().equals<Partial<{a: string}>>();
    });
    it('does not set as partial', () => {
        assert.tsType<MakePartial<{a: string}, false>>().equals<{a: string}>();
    });
    it('keeps partials as partial', () => {
        assert
            .tsType<MakePartial<{a: string; b?: string}, false>>()
            .equals<{a: string; b?: string}>();
    });
});

describe('IsIndexKey', () => {
    enum TestEnum {
        First = 'first',
        Second = 'second',
    }

    it('detects index keys', () => {
        assert.tsType<IsIndexKey<string>>().equals<true>();
        assert.tsType<IsIndexKey<number>>().equals<true>();
        assert.tsType<IsIndexKey<symbol>>().equals<true>();
        assert.tsType<IsIndexKey<`prefix-${string}`>>().equals<true>();
    });
    it('rejects literal keys', () => {
        assert.tsType<IsIndexKey<'a' | `prefix-${string}`>>().equals<false>();
        assert.tsType<IsIndexKey<'a' | 'b' | 3>>().equals<false>();
        assert.tsType<IsIndexKey<TestEnum>>().equals<false>();
        assert.tsType<IsIndexKey<never>>().equals<false>();
    });
});
