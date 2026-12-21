import {assert} from '@augment-vir/assert';
import {createArrayLogger, ensureError, omitObjectKeys, shellQuote} from '@augment-vir/common';
import {type PartialWithUndefined} from '@augment-vir/core';
import {describe, it, itCases} from '@augment-vir/test';
import {type AnyDuration} from '@date-vir/duration';
import {join} from 'node:path';
import {
    exitDuringKillFilePath,
    longRunningFilePath,
    longRunningFileWithStderr,
    nodePackageDir,
} from '../../file-paths.mock.js';
import {isOperatingSystem, OperatingSystem} from '../os/operating-system.js';
import {interpolationSafeWindowsPath, toPosixPath} from '../path/os-path.js';
import {
    logShellOutput,
    type LogShellOutputOptions,
    runShellCommand,
    type ShellOutput,
} from './shell.js';

const longRunningTestEnv = omitObjectKeys(process.env, [
    'FORCE_COLOR',
    'NO_COLOR',
]);

/** For tests of how a kill stops and lists processes, which it only does outside of Windows. */
const itExceptOnWindows = isOperatingSystem(OperatingSystem.Windows) ? it.skip : it;

/** Prints the process id of its child process and then waits for that child process. */
const printChildPidCommand = 'sleep 10 & echo $!; wait; echo done';

/**
 * Fails when `stdout` is anything other than the ids of processes that no longer exist, such as
 * when {@link printChildPidCommand} got past its `wait`. `kill -0` checks that a process exists
 * without ending it.
 */
async function assertPrintedProcessesAreGone(stdout: string) {
    assert.matches(stdout, /^(\d+\n)+$/);
    assert.notStrictEquals(
        (
            await runShellCommand(
                stdout
                    .trim()
                    .split('\n')
                    .map((processId) => `kill -0 ${processId}`)
                    .join(' || '),
            )
        ).exitCode,
        0,
    );
}

describe(runShellCommand.name, () => {
    it('produces expected output', async () => {
        assert.deepEquals(await runShellCommand('echo "hello there"'), {
            error: undefined,
            stderr: '',
            stdout: 'hello there\n',
            exitCode: 0,
            exitSignal: undefined,
        });
    });
    it('hooks up to the console', async () => {
        assert.deepEquals(
            await runShellCommand('echo "out"; >&2 echo "err"', {
                hookUpToConsole: true,
            }),
            {
                error: undefined,
                stderr: 'err\n',
                stdout: 'out\n',
                exitCode: 0,
                exitSignal: undefined,
            },
        );
    });

    it('uses custom dir correctly', async () => {
        assert.deepEquals(
            await runShellCommand('pwd', {
                cwd: import.meta.dirname,
            }),
            {
                error: undefined,
                stderr: '',
                stdout: `${toPosixPath(import.meta.dirname)}\n`,
                exitCode: 0,
                exitSignal: undefined,
            },
        );
    });

    it('grabs error', async () => {
        assert.isError((await runShellCommand('exit 1')).error);
    });

    it('promise is rejected when requested to do so', async () => {
        await assert.throws(
            runShellCommand('exit 2', {
                rejectOnError: true,
            }),
            {
                matchConstructor: Error,
            },
        );
    });

    it('shell stdoutCallback should get fired when stdout is written', async () => {
        const output: string[] = [];
        let counter = 0;
        const interval = setInterval(() => {
            output.push(String(counter++));
        }, 100);
        const finalResults = await runShellCommand(
            `tsx ${interpolationSafeWindowsPath(longRunningFilePath)}`,
            {
                env: longRunningTestEnv,
                rejectOnError: true,
                stdoutCallback(stdout) {
                    output.push(stdout.trim());
                },
            },
        );
        clearInterval(interval);

        const startIndex = output.indexOf('started');
        const endIndex = output.indexOf('ended');

        assert.isAbove(endIndex - startIndex, 5);
        assert.strictEquals(finalResults.stdout, 'started\nended\n');
    });

    it('shell stderrCallback should get fired when stderr is written', async () => {
        const output: string[] = [];
        let counter = 0;
        const interval = setInterval(() => {
            output.push(String(counter++));
        }, 100);
        const finalResults = await runShellCommand(
            `tsx ${interpolationSafeWindowsPath(longRunningFileWithStderr)}`,
            {
                env: longRunningTestEnv,
                rejectOnError: true,
                stderrCallback(stdout) {
                    output.push(stdout.trim());
                },
            },
        );
        clearInterval(interval);

        const startIndex = output.indexOf('started');
        const endIndex = output.indexOf('ended');

        assert.isAbove(endIndex - startIndex, 5);
        assert.strictEquals(finalResults.stderr, 'started\nended\n');
    });

    it('no buffer overflow errors', async () => {
        const packageLockPath = interpolationSafeWindowsPath(
            join(nodePackageDir, 'package-lock.json'),
        );

        const finalPhrase = 'end of line';

        const commandOutput = await runShellCommand(
            `seq 20 | xargs -I{} cat ${packageLockPath}; echo "${finalPhrase}"`,
        );

        if (!commandOutput.stdout.trim().endsWith(finalPhrase)) {
            console.error(commandOutput.stdout);
            throw new Error("didn't read all data");
        }

        assert.isUndefined(commandOutput.error);
    });

    it('passes shellQuote values through as single unmodified arguments', async () => {
        const values = [
            'hello world',
            "it's",
            '; echo injected',
            '$(echo substituted)',
            '`echo substituted`',
            'glob*',
            String.raw`C:\dir\file`,
            '',
        ];

        const commandOutput = await runShellCommand(
            [
                'printf',
                String.raw`'%s\n'`,
                ...values.map(shellQuote),
            ].join(' '),
        );

        assert.strictEquals(commandOutput.stdout, values.map((value) => `${value}\n`).join(''));
    });

    it('passes array arguments through unmodified', async () => {
        const values = [
            'hello world',
            "it's",
            '; echo injected',
            '$(echo substituted)',
            '%PATH%',
            '!PATH!',
            'a"b',
            'C:\\dir\\',
            'glob*',
            '',
        ];

        const commandOutput = await runShellCommand(
            [
                'node',
                '-e',
                'console.log(JSON.stringify(process.argv.slice(1)))',
                ...values,
            ],
            {
                rejectOnError: true,
            },
        );

        assert.deepEquals(JSON.parse(commandOutput.stdout), values);
    });

    it('runs npm from an array', async () => {
        const commandOutput = await runShellCommand(
            [
                'npm',
                '--version',
            ],
            {
                rejectOnError: true,
            },
        );

        assert.matches(commandOutput.stdout, /^\d+\.\d+\.\d+\n$/);
    });

    it('shows the quoted array in errors', async () => {
        const commandOutput = await runShellCommand([
            'node',
            '-e',
            'process.exit(3)',
        ]);

        assert.isError(commandOutput.error, {
            matchMessage: "Command failed: 'node' '-e' 'process.exit(3)'",
        });
        assert.isFalse('cause' in commandOutput.error);
    });

    it('rejects an empty array', async () => {
        await assert.throws(runShellCommand([]), {
            matchMessage: 'cannot be empty',
        });
    });

    it('does not leave a timeout running when the command cannot start', async () => {
        function countTimeouts() {
            return process.getActiveResourcesInfo().filter((resource) => resource === 'Timeout')
                .length;
        }
        const timeoutCount = countTimeouts();

        await assert.throws(
            runShellCommand([], {
                timeout: {
                    minutes: 10,
                },
            }),
            {
                matchMessage: 'cannot be empty',
            },
        );
        assert.isAtMost(countTimeouts(), timeoutCount);
    });

    itCases(
        async (timeout: Readonly<AnyDuration>) => {
            const startTime = Date.now();
            try {
                await runShellCommand('sleep 2', {
                    timeout,
                });
            } finally {
                assert.isBelow(Date.now() - startTime, 1000);
            }
        },
        [
            {
                it: 'rejects a timeout that is too long without running the command',
                input: {
                    days: 30,
                },
                throws: {
                    matchMessage: 'Timeout must be between',
                },
            },
            {
                it: 'rejects a negative timeout without running the command',
                input: {
                    milliseconds: -5,
                },
                throws: {
                    matchMessage: 'Timeout must be between',
                },
            },
        ],
    );

    it('reports a missing shell', async () => {
        const options = {
            shell: 'definitely-missing-shell',
        };

        assert.isError((await runShellCommand('echo hi', options)).error, {
            matchMessage: 'ENOENT',
        });
        await assert.throws(
            runShellCommand('echo hi', {
                ...options,
                rejectOnError: true,
            }),
            {
                matchMessage: 'ENOENT',
            },
        );
    });

    it('kills a silent command and its child processes when the timeout passes', async () => {
        const startTime = Date.now();
        const commandOutput = await runShellCommand(printChildPidCommand, {
            /** Long enough for a slow shell to start and print the process id. */
            timeout: {
                seconds: 2,
            },
        });

        assert.isBelow(Date.now() - startTime, 5000);
        await assertPrintedProcessesAreGone(commandOutput.stdout);
        assert.isError(commandOutput.error, {
            matchMessage: `Command timed out: ${printChildPidCommand}`,
        });
        assert.deepEquals(
            {
                killed: 'killed' in commandOutput.error && commandOutput.error.killed,
                cause: ensureError(commandOutput.error.cause).name,
            },
            {
                killed: true,
                cause: 'TimeoutError',
            },
        );
    });

    it('stops waiting, without an error, for a process that an exited command left running', async () => {
        const startTime = Date.now();
        const commandOutput = await runShellCommand('sleep 6 & echo started', {
            timeout: {
                seconds: 2,
            },
        });

        assert.isBelow(Date.now() - startTime, 5000);
        assert.deepEquals(commandOutput, {
            error: undefined,
            stderr: '',
            stdout: 'started\n',
            exitCode: 0,
            exitSignal: undefined,
        });
    });

    itExceptOnWindows('kills every process of a command that keeps starting more', async () => {
        /** A duration that no other process uses, to find the processes that this command started. */
        const sleepCommand = `sleep 71.${process.pid}`;
        const startProcessesCommand = `while true; do ${sleepCommand} & sleep 0.01; done`;

        /** Both the command and one of its child processes keep starting more processes. */
        await runShellCommand(`(${startProcessesCommand}) & ${startProcessesCommand}`, {
            timeout: {
                milliseconds: 500,
            },
        });

        assert.strictEquals(
            (await runShellCommand(`ps -A -o args | grep -c "^${sleepCommand}$"`)).stdout,
            '0\n',
        );
    });

    itExceptOnWindows(
        'still kills the command when its child processes cannot be listed',
        async () => {
            const startTime = Date.now();
            const commandPromise = runShellCommand('sleep 10', {
                timeout: {
                    milliseconds: 200,
                },
            });
            /** Without a `PATH`, the `ps` command that lists the child processes cannot be found. */
            const originalPath = process.env.PATH;
            process.env.PATH = '';
            try {
                const {error} = await commandPromise;

                assert.isBelow(Date.now() - startTime, 5000);
                assert.isError(error, {
                    matchMessage: 'Failed to kill the child processes of the command: sleep 10',
                });
                assert.isError(error, {
                    matchMessage: 'Command timed out: sleep 10',
                });
            } finally {
                process.env.PATH = originalPath;
            }
        },
    );

    it('does not report a command that finishes before the timeout', async () => {
        assert.deepEquals(
            await runShellCommand('echo hi', {
                timeout: {
                    seconds: 5,
                },
            }),
            {
                error: undefined,
                stderr: '',
                stdout: 'hi\n',
                exitCode: 0,
                exitSignal: undefined,
            },
        );
    });

    it('rejects when the timeout passes and rejectOnError is set', async () => {
        const startTime = Date.now();
        await assert.throws(
            runShellCommand('sleep 10', {
                timeout: {
                    milliseconds: 200,
                },
                rejectOnError: true,
            }),
            {
                matchMessage: 'Command timed out: sleep 10',
            },
        );
        assert.isBelow(Date.now() - startTime, 5000);
    });

    it('kills the command and its child processes when the signal aborts', async () => {
        const abortController = new AbortController();

        const startTime = Date.now();
        const commandOutput = await runShellCommand(printChildPidCommand, {
            signal: abortController.signal,
            /** Aborts once the command has printed the process id of its child process. */
            stdoutCallback() {
                abortController.abort();
            },
            timeout: {
                seconds: 30,
            },
        });

        assert.isBelow(Date.now() - startTime, 5000);
        await assertPrintedProcessesAreGone(commandOutput.stdout);
        assert.isError(commandOutput.error, {
            matchMessage: `Command aborted: ${printChildPidCommand}`,
        });
    });

    it('kills the command when the signal has already aborted', async () => {
        const startTime = Date.now();
        const commandOutput = await runShellCommand('sleep 10', {
            signal: AbortSignal.abort(),
        });

        assert.isBelow(Date.now() - startTime, 5000);
        assert.isError(commandOutput.error, {
            matchMessage: 'Command aborted: sleep 10',
        });
    });

    itExceptOnWindows(
        'kills the stopped processes when the process exits before the kill is done',
        async () => {
            await assertPrintedProcessesAreGone(
                (
                    await runShellCommand([
                        'tsx',
                        exitDuringKillFilePath,
                    ])
                ).stdout,
            );
        },
    );
});

describe(logShellOutput.name, () => {
    function testLogShellOutput(
        options: Omit<LogShellOutputOptions, 'logger'>,
        shellOutputOverride: PartialWithUndefined<Omit<ShellOutput, 'exitSignal'>> = {},
    ) {
        const {log, logs} = createArrayLogger({
            omitColors: true,
        });

        logShellOutput(
            {
                // @ts-expect-error: passing a string instead of an `Error` to make the output easier to test
                error: 'fake error',
                exitCode: 1,
                stdout: 'hi out',
                stderr: 'hi err',
                ...shellOutputOverride,
            },
            {
                ...options,
                logger: log,
            },
        );
        return logs;
    }

    itCases(testLogShellOutput, [
        {
            it: 'logs everything',
            inputs: [
                {
                    withLabels: true,
                },
            ],
            expect: {
                stdout: [
                    'exit code',
                    '1',
                    'stdout',
                    'hi out',
                    'stderr',
                    'error',
                ],
                stderr: [
                    'hi err',
                    'fake error',
                ],
            },
        },
        {
            it: 'ignores error',
            inputs: [
                {
                    withLabels: true,
                    ignoreError: true,
                },
            ],
            expect: {
                stdout: [
                    'exit code',
                    '1',
                    'stdout',
                    'hi out',
                    'stderr',
                ],
                stderr: ['hi err'],
            },
        },
        {
            it: 'omits labels',
            inputs: [{}],
            expect: {
                stdout: [
                    '1',
                    'hi out',
                ],
                stderr: [
                    'hi err',
                    'fake error',
                ],
            },
        },
        {
            it: 'logs nothing when there is nothing to log',
            inputs: [
                {},
                {
                    error: undefined,
                    exitCode: undefined,
                    stderr: undefined,
                    stdout: undefined,
                },
            ],
            expect: {
                stdout: [],
                stderr: [],
            },
        },
    ]);
});
