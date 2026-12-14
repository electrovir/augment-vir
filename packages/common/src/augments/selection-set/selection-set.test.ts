/* eslint-disable @typescript-eslint/no-empty-object-type */

import {assert} from '@augment-vir/assert';
import {type AnyObject, type JsonObject, type PartialWithUndefined} from '@augment-vir/core';
import {describe, it} from '@augment-vir/test';
import {type GenericSelectionSet, type SelectFrom, type SelectionSet} from './selection-set.js';

describe('PickSelection', () => {
    it('narrows to the selection set', () => {
        assert
            .tsType<
                SelectFrom<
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
                        hi: true;
                        bye: false;
                        parent: {
                            child: true;
                        };
                    }
                >
            >()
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

    it('allows selecting into potentially undefined properties', () => {
        assert
            .tsType<
                SelectFrom<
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
            .equals<{
                top?:
                    | undefined
                    | {
                          mid: {low: string[]};
                      };
            }>();
    });

    it('selects through arrays', () => {
        assert
            .tsType<
                SelectFrom<
                    {
                        child: {grandChild: string; grandChild2: number}[];
                        child2: {grandChild3: string};
                    },
                    {
                        child: {
                            grandChild: true;
                        };
                    }
                >
            >()
            .equals<{
                child: {
                    grandChild: string;
                }[];
            }>();
    });
    it('works on unions', () => {
        assert
            .tsType<
                SelectFrom<
                    {
                        child: {a: string} | {b: number};
                    },
                    {
                        child: {
                            a: true;
                        };
                    }
                >
            >()
            .equals<{
                child:
                    | {
                          a: string;
                      }
                    | {};
            }>();
    });
    it('fails on an invalid selection set', () => {
        assert
            .tsType<
                // eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type
                SelectFrom<
                    {
                        child: {a: string} | {b: number};
                    },
                    // @ts-expect-error: intentionally wrong selection set
                    {
                        something: {
                            totally: {
                                wrong: true;
                            };
                        };
                    }
                >
            >()
            .equals<{}>();
    });
    it('selects from a type with a recursive index signature', () => {
        assert
            .tsType<
                SelectFrom<
                    JsonObject & {
                        name: string;
                    },
                    {
                        name: true;
                    }
                >
            >()
            .equals<{
                name: string;
            }>();
    });
    it('selects with a selection value that is either true or nested', () => {
        assert
            .tsType<
                SelectFrom<
                    {
                        a: {
                            b: string;
                            c: number;
                        };
                    },
                    {
                        a:
                            | true
                            | {
                                  b: true;
                              };
                    }
                >
            >()
            .equals<{
                a: {
                    b: string;
                    c: number;
                };
            }>();
    });
    it('fails on an invalid nested key', () => {
        assert
            .tsType<
                SelectFrom<
                    {
                        a: {
                            b: {
                                c: string;
                            };
                        };
                    },
                    // @ts-expect-error: intentionally wrong nested key
                    {
                        a: {
                            b: {
                                d: true;
                            };
                        };
                    }
                >
            >()
            .equals<{
                a: {
                    b: {};
                };
            }>();
    });
    it('accepts a generic selection', () => {
        type SelectGeneric<
            Full extends AnyObject,
            Selection extends SelectionSet<Full>,
        > = SelectFrom<Full, Selection>;

        assert
            .tsType<
                SelectGeneric<
                    {
                        a: string;
                        b: number;
                    },
                    {
                        a: true;
                    }
                >
            >()
            .equals<{
                a: string;
            }>();
    });
    it('selects from an index signature that recurses through an array', () => {
        type Tree = {
            [key: string]: Tree[] | string;
        };

        assert
            .tsType<
                SelectFrom<
                    {
                        name: string;
                        tree: Tree;
                    },
                    {
                        name: true;
                        tree: {
                            leaf: true;
                        };
                    }
                >
            >()
            .equals<{
                name: string;
                tree: {
                    leaf: Tree[] | string;
                };
            }>();
    });
    it('fails on an invalid nested key in a type with a recursive index signature', () => {
        assert
            .tsType<
                SelectFrom<
                    JsonObject & {
                        nested: {
                            a: string;
                        };
                    },
                    // @ts-expect-error: intentionally wrong nested key
                    {
                        nested: {
                            b: true;
                        };
                    }
                >
            >()
            .equals<{
                nested: {};
            }>();
    });
});

describe('SelectionSet', () => {
    it('preserves an empty object', () => {
        // eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type
        assert.tsType<SelectionSet<{}>>().equals<{}>();
    });
    it('defines a selection set', () => {
        assert
            .tsType<
                SelectionSet<{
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
                    };
                }>
            >()
            .equals<{
                hi?: boolean;
                bye?: boolean;
                parent?:
                    | boolean
                    | {
                          child?:
                              | boolean
                              | {
                                    grandChild?:
                                        | boolean
                                        | {
                                              child?: boolean;
                                              child2?: boolean;
                                              child3?: boolean;
                                          };
                                };
                      };
            }>();
    });

    it('allows selecting into potentially undefined properties', () => {
        const test: SelectionSet<PartialWithUndefined<{top: {mid: {low: string[]}}}>> = {
            top: {
                mid: {
                    low: true,
                },
            },
        };

        assert.deepEquals(test, {
            top: {
                mid: {
                    low: true,
                },
            },
        });
    });

    it('combines unions', () => {
        assert
            .tsType<
                SelectionSet<{
                    child: {grandChild: string} | {differentGrandChild: string};
                }>
            >()
            .equals<{
                child?:
                    | boolean
                    | (Partial<{
                          grandChild: boolean;
                      }> &
                          Partial<{
                              differentGrandChild: boolean;
                          }>);
            }>();
    });

    it('skips arrays', () => {
        assert
            .tsType<
                SelectionSet<{
                    child: [
                        {grandChild: string},
                        {differentGrandChild: string},
                    ];
                }>
            >()
            .equals<{
                child?:
                    | boolean
                    | (Partial<{
                          grandChild: boolean;
                      }> &
                          Partial<{
                              differentGrandChild: boolean;
                          }>);
            }>();
    });
});

describe('GenericSelectionSet', () => {
    it('is compatible with SelectionSet', () => {
        assert.tsType<SelectionSet<AnyObject>>().matches<GenericSelectionSet>();

        assert
            .tsType<
                SelectionSet<{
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
                    };
                }>
            >()
            .matches<GenericSelectionSet>();
    });
});
