import {assert} from '@augment-vir/assert';
import {type AnyObject, type PackageJson, type SetRequired} from '@augment-vir/core';
import {describe, it, itCases} from '@augment-vir/test';
import {selectFrom} from './select-from.js';
import {type SelectFrom, type SelectionSet} from './selection-set.js';

describe(selectFrom.name, () => {
    it('selects with a generic selection', () => {
        function selectGeneric<Full extends AnyObject, Selection extends SelectionSet<Full>>(
            full: Full,
            selection: Selection,
        ): SelectFrom<Full, Selection> {
            return selectFrom<Full, Selection>(full, selection);
        }

        assert.deepEquals(
            selectGeneric(
                {
                    a: 1,
                    b: 2,
                },
                {
                    a: true,
                },
            ),
            {
                a: 1,
            },
        );
    });
    it('does not select an unselected __proto__ key', () => {
        assert.deepEquals(
            Reflect.ownKeys(
                selectFrom<Record<string, unknown>, {a: true}>(
                    JSON.parse('{"__proto__": {"isAdmin": true}, "a": 1}'),
                    {
                        a: true,
                    },
                ),
            ),
            [
                'a',
            ],
        );
    });

    it('selects from a type with a recursive index signature', () => {
        const packageJson: SetRequired<PackageJson, 'name'> = {
            name: 'example',
            version: '1.0.0',
        };

        assert
            .tsType(
                selectFrom(packageJson, {
                    name: true,
                }),
            )
            .equals<{
                name: string;
            }>();
    });
    it('rejects an invalid nested key', () => {
        selectFrom(
            {
                a: {
                    b: 1,
                },
            },
            {
                a: {
                    // @ts-expect-error: intentionally wrong nested key
                    c: true,
                },
            },
        );
    });
    it('rejects an invalid key under arrays and optional or null properties', () => {
        const full: {
            list: {
                a: number;
            }[];
            maybe?:
                | {
                      a: number;
                  }
                | null
                | undefined;
        } = {
            list: [
                {
                    a: 1,
                },
            ],
        };

        selectFrom(full, {
            list: {
                // @ts-expect-error: intentionally wrong key under an array
                b: true,
            },
        });
        selectFrom(full, {
            maybe: {
                // @ts-expect-error: intentionally wrong key under an optional property
                b: true,
            },
        });
    });
    it('checks selections under index signatures', () => {
        const byName: Record<
            string,
            {
                a: number;
                b: number;
            }
        > = {
            foo: {
                a: 1,
                b: 2,
            },
        };
        const byIndex: {
            [index: number]: {
                a: number;
            };
        } = {
            0: {
                a: 1,
            },
        };

        assert.deepEquals(
            selectFrom(byName, {
                foo: {
                    a: true,
                },
            }),
            {
                foo: {
                    a: 1,
                },
            },
        );
        selectFrom(byName, {
            foo: {
                // @ts-expect-error: intentionally wrong key under a string index signature
                c: true,
            },
        });
        selectFrom(byName, {
            // @ts-expect-error: intentionally wrong value under a string index signature
            foo: 5,
        });
        selectFrom(byIndex, {
            0: {
                // @ts-expect-error: intentionally wrong key under a number index signature
                c: true,
            },
        });
        selectFrom(
            {
                byIndex,
            },
            {
                byIndex: {
                    0: {
                        // @ts-expect-error: intentionally wrong key under a nested number index signature
                        c: true,
                    },
                },
            },
        );
        assert
            .tsType(
                selectFrom(byIndex, {
                    0: {
                        a: true,
                    },
                }),
            )
            .equals<{
                0: {
                    a: number;
                };
            }>();
        assert.deepEquals(
            selectFrom(
                {
                    0: 'zero',
                    1: 1,
                },
                {
                    0: true,
                },
            ),
            {
                0: 'zero',
            },
        );
    });
    it('preserves nested optional properties', () => {
        type ExampleWithOptional = {
            a: string;
            b?: number;
            c: {
                d?: RegExp;
                e?: {
                    f?: Set<string>;
                };
            };
        };

        assert
            .tsType<
                SelectFrom<
                    ExampleWithOptional,
                    {
                        b: true;
                        c: {
                            d: true;
                            e: true;
                        };
                    }
                >
            >()
            .slowEquals<{
                b?: number;
                c: {
                    d?: RegExp;
                    e?: {
                        f?: Set<string>;
                    };
                };
            }>();
    });

    it('has proper types', () => {
        selectFrom(
            {
                hi: 'hi',
                bye: 3,
                parent: {
                    child: {
                        grandChild: {
                            child: 'hi',
                            child2: 3,
                            child3: /something/,
                        },
                    },
                    child2: {
                        grandChild2: {
                            deep: 'hi',
                            another: 3,
                        },
                    },
                },
            },
            {
                // @ts-expect-error: q is not a valid key
                q: true,
            },
        );

        const entry = {
            hi: 'hi',
            bye: 3,
            parent: {
                child: {
                    grandChild: {
                        child: 'hi',
                        child2: 3,
                        child3: /something/,
                    },
                },
                child2: {
                    grandChild2: {
                        deep: 'hi',
                        another: 3,
                    },
                },
            },
        };

        assert
            .tsType(
                selectFrom(entry, {
                    hi: true,
                    bye: false,
                    parent: {
                        child: true,
                    },
                }),
            )
            .equals<
                SelectFrom<
                    typeof entry,
                    {
                        hi: true;
                        bye: false;
                        parent: {
                            child: true;
                        };
                    }
                >
            >();

        assert
            .tsType(
                selectFrom(entry, {
                    hi: true,
                    bye: false,
                    parent: {
                        child: true,
                    },
                }),
            )
            .equals<{
                hi: string;
                parent: {
                    child: {
                        grandChild: {
                            child: string;
                            child2: number;
                            child3: RegExp;
                        };
                    };
                };
            }>();
    });

    itCases(selectFrom, [
        {
            it: 'picks from selection',
            inputs: [
                {
                    hi: 'hi',
                    bye: 3,
                    parent: {
                        child: {
                            grandChild: {
                                child: 'hi',
                                child2: 3,
                                child3: /something/,
                            },
                        },
                        child2: {
                            grandChild2: {
                                deep: 'hi',
                                another: 3,
                            },
                        },
                    },
                },
                {
                    hi: true,
                    bye: false,
                    parent: {
                        child: true,
                    },
                },
            ],
            expect: {
                hi: 'hi',
                parent: {
                    child: {
                        grandChild: {
                            child: 'hi',
                            child2: 3,
                            child3: /something/,
                        },
                    },
                },
            },
        },
        {
            it: 'handles an invalid selection set',
            inputs: [
                {
                    hi: 'hi',
                    bye: 3,
                    parent: {
                        child: {
                            grandChild: {
                                child: 'hi',
                                child2: 3,
                                child3: /something/,
                            },
                        },
                        child2: {
                            grandChild2: {
                                deep: 'hi',
                                another: 3,
                            },
                        },
                    },
                },
                {
                    q: true,
                },
            ],
            expect: {},
        },
        {
            it: 'handles arrays',
            inputs: [
                {
                    hi: 'hi',
                    bye: 3,
                    parent: [
                        {
                            child: {
                                grandChild: {
                                    child: 'hi',
                                    child2: 3,
                                    child3: /something/,
                                },
                            },
                        },
                        {
                            child: {
                                grandChild: {
                                    child: 'hi',
                                    child2: 4,
                                    child3: /something/,
                                },
                            },
                        },
                    ],
                },
                {
                    hi: true,
                    bye: false,
                    parent: {
                        child: {
                            grandChild: {
                                child2: true,
                            },
                        },
                    },
                },
            ],
            expect: {
                hi: 'hi',
                parent: [
                    {
                        child: {
                            grandChild: {
                                child2: 3,
                            },
                        },
                    },
                    {
                        child: {
                            grandChild: {
                                child2: 4,
                            },
                        },
                    },
                ],
            },
        },
    ]);
});
