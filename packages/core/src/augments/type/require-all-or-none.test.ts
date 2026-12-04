/* eslint-disable @typescript-eslint/no-empty-object-type -- these type tests intentionally use the `{}` identity type, matching type-fest. */
import {assert} from '@augment-vir/assert';
import {describe, it} from '@augment-vir/test';
import {type RequireAllOrNone} from './require-all-or-none.js';

type AllOrNone = RequireAllOrNone<Partial<Record<'foo' | 'bar', true>>>;
type BothOrNeither = RequireAllOrNone<Record<'foo' | 'bar' | 'baz', true>, 'bar' | 'baz'>;

describe('RequireAllOrNone', () => {
    it('allows all or none of all keys', () => {
        assert.tsType<{}>().matches<AllOrNone>();
        assert.tsType<{foo: true; bar: true}>().matches<AllOrNone>();
    });

    it('rejects some but not all of all keys', () => {
        assert.tsType<{foo: true}>().notMatches<AllOrNone>();
        assert.tsType<{bar: true}>().notMatches<AllOrNone>();
    });

    it('keeps non-listed keys required', () => {
        assert.tsType<{foo: true}>().matches<BothOrNeither>();
        assert.tsType<{foo: true; bar: true; baz: true}>().matches<BothOrNeither>();
    });

    it('rejects missing required keys or a partial set of listed keys', () => {
        assert.tsType<{}>().notMatches<BothOrNeither>();
        assert.tsType<{bar: true; baz: true}>().notMatches<BothOrNeither>();
        assert.tsType<{foo: true; bar: true}>().notMatches<BothOrNeither>();
        assert.tsType<{foo: true; baz: true}>().notMatches<BothOrNeither>();
    });

    it('leaves the object unchanged when the key set is empty', () => {
        assert
            .tsType<RequireAllOrNone<{a?: string; b: number}, never>>()
            .matches<{a?: string; b: number}>();
        assert
            .tsType<{a?: string; b: number}>()
            .matches<RequireAllOrNone<{a?: string; b: number}, never>>();
    });
});
