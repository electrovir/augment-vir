import {assert} from '@augment-vir/assert';
import {type AnyObject, type PartialWithUndefined} from '@augment-vir/core';
import {describe, it, itCases} from '@augment-vir/test';
import {type PickCollapsedSelection, selectCollapsedFrom} from './select-collapsed.js';
import {type GenericSelectionSet, type SelectionSet} from './selection-set.js';

describe(selectCollapsedFrom.name, () => {
    function testSelectCollapsedFrom(full: AnyObject, selection: GenericSelectionSet) {
        return selectCollapsedFrom(full, selection) as any;
    }

    itCases(testSelectCollapsedFrom, [
        {
            it: 'collapses a selection',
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
                    parent: {
                        child: {
                            grandChild: {
                                child2: true,
                            },
                        },
                    },
                },
            ],
            expect: [
                3,
                4,
            ],
        },
        {
            it: 'collapses a simpler case',
            inputs: [
                [
                    {
                        child: {
                            grandChild: 'hi',
                            grandChild2: 3,
                            grandChild3: /something/,
                        },
                    },
                    {
                        child: {
                            grandChild: 'hi',
                            grandChild2: 4,
                            grandChild3: /something/,
                        },
                    },
                ],
                {
                    child: {
                        grandChild2: true,
                    },
                },
            ],
            expect: [
                3,
                4,
            ],
        },
        {
            it: 'stops collapsing if there are more than 1 key',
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
                            grandChild: {
                                child: 'hi',
                                child2: 4,
                                child3: /something/,
                            },
                        },
                    },
                },
                {
                    parent: {
                        child: {
                            grandChild: {
                                child: true,
                            },
                        },
                        child2: {
                            grandChild: {
                                child2: true,
                            },
                        },
                    },
                },
            ],
            expect: {
                child: {
                    grandChild: {
                        child: 'hi',
                    },
                },
                child2: {
                    grandChild: {
                        child2: 4,
                    },
                },
            },
        },
        {
            it: 'does not collapse past the selected object',
            inputs: [
                {
                    entries: {
                        one: {
                            child: 1,
                            child2: 2,
                        },
                    },
                },
                {
                    entries: true,
                },
            ],
            expect: {
                one: {
                    child: 1,
                    child2: 2,
                },
            },
        },
        {
            it: 'handles an undefined mid-value',
            inputs: [
                {
                    hi: 'hi',
                    bye: 3,
                    parent: {
                        child: undefined,
                        child2: {
                            grandChild: {
                                child: 'hi',
                                child2: 4,
                                child3: /something/,
                            },
                        },
                    },
                },
                {
                    parent: {
                        child: {
                            grandChild: {
                                child2: true,
                            },
                        },
                    },
                },
            ],
            expect: undefined,
        },
        {
            it: 'handles an undefined mid-value in array',
            inputs: [
                {
                    hi: 'hi',
                    bye: 3,
                    parent: [
                        {
                            child: undefined,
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
                    parent: {
                        child: {
                            grandChild: {
                                child2: true,
                            },
                        },
                    },
                },
            ],
            expect: [
                undefined,
                4,
            ],
        },
    ]);

    it('has proper types', () => {
        assert
            .tsType(
                selectCollapsedFrom(
                    {
                        hi: 'hi',
                        bye: 3,
                        parent: {
                            child: undefined as
                                | undefined
                                | {
                                      grandChild: {
                                          child: string;
                                          child2: number;
                                          child3: RegExp;
                                      };
                                  },
                            child2: {
                                grandChild: {
                                    child: 'hi',
                                    child2: 4,
                                    child3: /something/,
                                },
                            },
                        },
                    },
                    {
                        parent: {
                            child: {
                                grandChild: {
                                    child2: true,
                                },
                            },
                        },
                    },
                ),
            )
            .equals<number | undefined>();
    });
    it('selects with a generic selection', () => {
        function selectCollapsedGeneric<
            Full extends AnyObject,
            Selection extends SelectionSet<Full>,
        >(full: Full, selection: Selection): PickCollapsedSelection<Full, Selection> {
            return selectCollapsedFrom<Full, Selection>(full, selection);
        }

        assert.strictEquals(
            selectCollapsedGeneric(
                {
                    a: {
                        b: 1,
                    },
                    c: 2,
                },
                {
                    a: {
                        b: true,
                    },
                },
            ),
            1,
        );
    });
    it('rejects an invalid nested key', () => {
        selectCollapsedFrom(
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
});

describe('PickCollapsedSelection', () => {
    it('collapses selection', () => {
        assert
            .tsType<
                PickCollapsedSelection<
                    {
                        hi: string;
                        bye: number;
                        parent: {
                            child: {
                                grandChild: {
                                    child: string;
                                    child2: number;
                                    child3: RegExp;
                                };
                            };
                            child2: {
                                grandChild2: {
                                    deep: string;
                                    another: number;
                                };
                            };
                        };
                    },
                    {
                        parent: {
                            child: true;
                        };
                    }
                >
            >()
            .equals<{
                grandChild: {
                    child: string;
                    child2: number;
                    child3: RegExp;
                };
            }>();
    });

    it('allows selecting into potentially undefined properties', () => {
        assert
            .tsType<
                PickCollapsedSelection<
                    {top: {mid: {low: string[]}}},
                    {
                        top: {
                            mid: {
                                low: true;
                            };
                        };
                    }
                >
            >()
            .equals<string[]>();

        assert
            .tsType<
                PickCollapsedSelection<
                    PartialWithUndefined<{top: {mid: {low: string[]}}}>,
                    {
                        top: {
                            mid: {
                                low: true;
                            };
                        };
                    }
                >
            >()
            .equals<undefined | string[]>();
    });

    it('collapses to a primitive', () => {
        assert
            .tsType<
                PickCollapsedSelection<
                    {
                        hi: string;
                        bye: number;
                        parent: {
                            child: {
                                grandChild: {
                                    child: string;
                                    child2: number;
                                    child3: RegExp;
                                };
                            };
                            child2: {
                                grandChild2: {
                                    deep: string;
                                    another: number;
                                };
                            };
                        };
                    },
                    {
                        parent: {
                            child: {
                                grandChild: {
                                    child3: true;
                                };
                            };
                        };
                    }
                >
            >()
            .equals<RegExp>();
    });
    it('preserves selections with multiple branches', () => {
        assert
            .tsType<
                PickCollapsedSelection<
                    {
                        hi: string;
                        bye: number;
                        parent: {
                            child: {
                                grandChild: {
                                    child: string;
                                    child2: number;
                                    child3: RegExp;
                                };
                            };
                            child2: {
                                grandChild2: {
                                    deep: string;
                                    another: number;
                                };
                            };
                        };
                    },
                    {
                        parent: {
                            child: {
                                grandChild: {
                                    child3: true;
                                };
                            };
                        };
                        bye: true;
                    }
                >
            >()
            .equals<{
                bye: number;
                parent: {
                    child: {
                        grandChild: {
                            child3: RegExp;
                        };
                    };
                };
            }>();
    });
});
