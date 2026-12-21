import {check} from '@augment-vir/assert';
import {
    combineErrors,
    log,
    setSafeTimeout,
    shellQuote,
    wrapInTry,
    type Logger,
} from '@augment-vir/common';
import {
    type MaybePromise,
    type PartialWithUndefined,
    type RequiredAndNotNull,
} from '@augment-vir/core';
import {type AnyDuration} from '@date-vir/duration';
import {
    execFile,
    spawn,
    type ChildProcess,
    type ExecException,
    type SpawnOptions,
} from 'node:child_process';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {defineTypedCustomEvent, ListenTarget} from 'typed-event-target';
import {isOperatingSystem, OperatingSystem} from '../os/operating-system.js';

/**
 * All output from {@link runShellCommand}.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export type ShellOutput = {
    error: undefined | Error;
    stderr: string;
    stdout: string;
    exitCode: number | undefined;
    exitSignal: NodeJS.Signals | undefined;
};

/**
 * An event that indicates that the shell command just wrote to stdout.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export class ShellStdoutEvent extends defineTypedCustomEvent<string | Buffer>()('shell-stdout') {}
/**
 * An event that indicates that the shell command just wrote to stderr.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export class ShellStderrEvent extends defineTypedCustomEvent<string | Buffer>()('shell-stderr') {}
/**
 * An event that indicates that the shell command is finished. This contains an exit code or an exit
 * signal. Based on the Node.js documentation, either one or the other is defined, never both at the
 * same time.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export class ShellDoneEvent extends defineTypedCustomEvent<{
    exitCode: number | undefined;
    exitSignal: NodeJS.Signals | undefined;
}>()('shell-done') {}
/**
 * An event that indicates that the shell command errored.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export class ShellErrorEvent extends defineTypedCustomEvent<Error>()('shell-error') {}

/**
 * A shell command listen target that emits events.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export class ShellTarget extends ListenTarget<
    ShellStdoutEvent | ShellStderrEvent | ShellDoneEvent | ShellErrorEvent
> {
    constructor(public readonly childProcess: ChildProcess) {
        super();
    }
}

/**
 * Either a command line for the shell to run, or an array of a program and its arguments. An array
 * is turned into a command line by quoting each entry with {@link shellQuote} and joining the
 * entries with spaces, so each entry reaches the program as one unmodified argument. That quoting
 * is only correct for POSIX shells, such as `bash`, `sh`, and `zsh`.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export type ShellCommand = string | ReadonlyArray<string>;

/**
 * Options for {@link streamShellCommand}.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export type StreamShellCommandOptions = PartialWithUndefined<{
    cwd: string;
    env: NodeJS.ProcessEnv;
    /**
     * The shell that runs the command. An array command is quoted for POSIX shells only, so pass a
     * string command when this is another kind of shell, such as `cmd.exe` or PowerShell.
     *
     * @default 'bash'
     */
    shell: string;
    /**
     * Kill the command, and the processes descended from it, once this much time has passed. A
     * process whose parent has already exited cannot be traced back to the command, so it keeps
     * running. The kill is reported as an error. If the command has already exited by then, nothing
     * is killed or reported: the output of any process that it left running is just no longer
     * waited for. A duration that {@link setSafeTimeout} does not accept throws an error before the
     * command starts.
     */
    timeout: AnyDuration;
    /** Kill the command when this signal aborts, with the same behavior as when `timeout` passes. */
    signal: AbortSignal;
    /** Automatically hook up stdout and stderr printing to the caller's console methods. */
    hookUpToConsole: boolean;
}>;

/* node:coverage disable: cannot test Windows specific behavior on all systems. */

// cspell:word taskkill
async function killWindowsProcessTree(pid: number) {
    await new Promise<void>((resolve, reject) => {
        spawn(
            join(process.env.SystemRoot || String.raw`C:\Windows`, 'System32', 'taskkill.exe'),
            [
                '/pid',
                `${pid}`,
                '/t',
                '/f',
            ],
            {
                stdio: 'ignore',
            },
        )
            .on('error', reject)
            .on('close', () => resolve());
    });
}

/* node:coverage enable */

/** Recursion prevents TypeScript from inferring the return type. */
function collectDescendantProcessIds(
    parentPid: number,
    processes: ReadonlyArray<Readonly<{pid: number; parentPid: number}>>,
): number[] {
    return processes.flatMap((entry) => {
        return entry.parentPid === parentPid
            ? [
                  entry.pid,
                  ...collectDescendantProcessIds(entry.pid, processes),
              ]
            : [];
    });
}

async function listDescendantProcessIds(pid: number) {
    const {stdout} = await promisify(execFile)('ps', [
        '-A',
        '-o',
        'pid,ppid',
    ]);

    return collectDescendantProcessIds(
        pid,
        [...stdout.matchAll(/^ *(\d+) +(\d+) *$/gm)].map(
            ([
                ,
                processId,
                parentPid,
            ]) => {
                return {
                    pid: Number(processId),
                    parentPid: Number(parentPid),
                };
            },
        ),
    );
}

/** Returns the processes that the signal reached. */
function signalProcesses(processIds: ReadonlyArray<number>, signal: NodeJS.Signals) {
    return processIds.filter((pid) => {
        /**
         * This throws for a process that has already exited and for a process that the current user
         * may not signal.
         */
        return wrapInTry(() => process.kill(pid, signal), {
            fallbackValue: false,
        });
    });
}

/**
 * Kills that stopped processes are still waiting for. A stopped process stays stopped forever when
 * the current process exits without killing it.
 */
const pendingKills = new Set<() => void>();

function runPendingKills() {
    pendingKills.forEach((kill) => kill());
}

/** Calls `kill` once `run` has settled, or when the current process exits before then. */
async function killAfter({
    run,
    kill,
}: Readonly<{
    run: () => Promise<void>;
    kill: () => void;
}>) {
    /** One listener for every kill, because Node.js warns when an event has many listeners. */
    if (!process.listeners('exit').includes(runPendingKills)) {
        process.on('exit', runPendingKills);
    }
    pendingKills.add(kill);
    try {
        await run();
    } finally {
        pendingKills.delete(kill);
        kill();
    }
}

/**
 * Stops every descendant of a stopped process before killing any of them, listing them again until
 * a listing has no new process that can be stopped. A descendant that is still running can start
 * another process after the listing, and a process whose parent has been killed can no longer be
 * found through that parent.
 */
async function killDescendants(pid: number, stoppedProcessIds: ReadonlyArray<number> = []) {
    const newProcessIds = signalProcesses(
        (await listDescendantProcessIds(pid)).filter(
            (descendantPid) => !stoppedProcessIds.includes(descendantPid),
        ),
        'SIGSTOP',
    );

    if (!newProcessIds.length) {
        return;
    }

    await killAfter({
        async run() {
            await killDescendants(pid, [
                ...stoppedProcessIds,
                ...newProcessIds,
            ]);
        },
        kill() {
            signalProcesses(newProcessIds, 'SIGKILL');
        },
    });
}

async function killProcessTree(childProcess: ChildProcess, pid: number) {
    await killAfter({
        async run() {
            /* node:coverage ignore next 3: cannot test Windows specific behavior on all systems. */
            if (isOperatingSystem(OperatingSystem.Windows)) {
                await killWindowsProcessTree(pid);
            } else {
                childProcess.kill('SIGSTOP');
                await killDescendants(pid);
            }
        },
        /** The command itself still has to die when killing its child processes fails. */
        kill() {
            childProcess.kill('SIGKILL');
        },
    });
}

/**
 * Clears the timeout when the command cannot start. Its timer otherwise keeps the Node.js process
 * alive until it fires.
 */
function spawnOrClearTimeout(
    commandText: string,
    spawnOptions: Readonly<SpawnOptions>,
    timeoutId: ReturnType<typeof setSafeTimeout> | undefined,
) {
    try {
        return spawn(commandText, spawnOptions);
    } catch (error) {
        clearTimeout(timeoutId);
        throw error;
    }
}

/**
 * Runs a shell command and returns a {@link ShellTarget} instance for directly hooking into shell
 * events. This allows instant reactions to shell events but in a less convenient API compared to
 * {@link runShellCommand}.
 *
 * @category Node : Terminal
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 * @see
 * - {@link runShellCommand}: a higher level and more succinct way of running a shell command.
 */
export function streamShellCommand(
    command: ShellCommand,
    {
        cwd,
        env = process.env,
        shell = 'bash',
        timeout,
        signal,
        hookUpToConsole = false,
    }: StreamShellCommandOptions = {},
): ShellTarget {
    const commandText = check.isString(command) ? command : command.map(shellQuote).join(' ');
    const timeoutController = new AbortController();
    /** Set before the command starts so that a `timeout` that throws leaves nothing running. */
    const timeoutId =
        timeout &&
        setSafeTimeout(() => {
            timeoutController.abort(new DOMException('The command timed out.', 'TimeoutError'));
        }, timeout);
    const childProcess = spawnOrClearTimeout(
        commandText,
        {
            shell,
            cwd,
            env,
            stdio: hookUpToConsole ? [process.stdin] : undefined,
        },
        timeoutId,
    );
    const shellTarget = new ShellTarget(childProcess);

    const abortSignal = AbortSignal.any(
        [
            signal,
            timeoutController.signal,
        ].filter((value) => value != undefined),
    );
    let isKilled = false;
    async function killTree() {
        /** Killing an exited command fails, or hits an unrelated process that reuses its pid. */
        if (
            childProcess.pid != undefined &&
            childProcess.exitCode == undefined &&
            childProcess.signalCode == undefined
        ) {
            isKilled = true;
            try {
                await killProcessTree(childProcess, childProcess.pid);
            } catch (error) {
                shellTarget.dispatch(
                    new ShellErrorEvent({
                        detail: new Error(
                            `Failed to kill the child processes of the command: ${commandText}`,
                            {
                                cause: error,
                            },
                        ),
                    }),
                );
            }
        }
        /**
         * Any process that outlives the kill (such as one that an already exited command left
         * running) holds these open, and "close" does not emit until they are all closed.
         */
        childProcess.stdout?.destroy();
        childProcess.stderr?.destroy();
    }
    if (abortSignal.aborted) {
        void killTree();
    } else {
        abortSignal.addEventListener('abort', killTree, {
            once: true,
        });
    }

    /** Type guards. */
    /* node:coverage ignore next 5 */
    if (!childProcess.stdout) {
        throw new Error('stdout emitter was not created by exec for some reason.');
    } else if (!childProcess.stderr) {
        throw new Error('stderr emitter was not created by exec for some reason.');
    }

    childProcess.stdout.on('data', (chunk) => {
        shellTarget.dispatch(
            new ShellStdoutEvent({
                detail: chunk,
            }),
        );
    });
    childProcess.stderr.on('data', (chunk) => {
        shellTarget.dispatch(
            new ShellStderrEvent({
                detail: chunk,
            }),
        );
    });

    childProcess.on('error', (error) => {
        shellTarget.dispatch(
            new ShellErrorEvent({
                detail: error,
            }),
        );
    });
    /**
     * Based on the Node.js documentation, we should listen to "close" instead of "exit" because the
     * io streams will be finished when "close" emits. Also "close" always emits after "exit"
     * anyway.
     */
    childProcess.on('close', (inputExitCode, inputExitSignal) => {
        abortSignal.removeEventListener('abort', killTree);
        clearTimeout(timeoutId);
        /** Idk how to control exitCode or exitSignal being null or not-null. */
        /* node:coverage ignore next 2 */
        const exitCode: number | undefined = inputExitCode ?? undefined;
        const exitSignal: NodeJS.Signals | undefined = inputExitSignal ?? undefined;

        if ((exitCode != undefined && exitCode !== 0) || exitSignal != undefined || isKilled) {
            /** `abortSignal` keeps the reason of whichever aborted first, `signal` or the timeout. */
            const killDescription =
                abortSignal.reason === timeoutController.signal.reason ? 'timed out' : 'aborted';
            const execException: ExecException & {cwd?: string | undefined} = Object.assign(
                new Error(
                    `Command ${isKilled ? killDescription : 'failed'}: ${commandText}`,
                    isKilled
                        ? {
                              cause: abortSignal.reason,
                          }
                        : undefined,
                ),
                {
                    cmd: commandText,
                },
            );
            if (exitCode != undefined) {
                execException.code = exitCode;
            }
            /* node:coverage ignore next 3: idk how to get this to trigger */
            if (exitSignal != undefined) {
                execException.signal = exitSignal;
            }
            execException.killed = isKilled || childProcess.killed;
            execException.cwd = cwd;
            shellTarget.dispatch(
                new ShellErrorEvent({
                    detail: execException,
                }),
            );
        }
        shellTarget.dispatch(
            new ShellDoneEvent({
                detail: {
                    exitCode,
                    exitSignal,
                },
            }),
        );
    });

    return shellTarget;
}

/**
 * Options for {@link runShellCommand}.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export type RunShellCommandOptions = StreamShellCommandOptions &
    PartialWithUndefined<{
        /** @default false */
        rejectOnError: boolean;
        /** Callback to call whenever the shell logs to stdout. */
        stdoutCallback: (
            stdout: string,
            childProcess: ChildProcess,
        ) => MaybePromise<void> | undefined;
        /** Callback to call whenever the shell logs to stderr. */
        stderrCallback: (
            stderr: string,
            childProcess: ChildProcess,
        ) => MaybePromise<void> | undefined;
    }>;

/**
 * Runs a shell command and returns its output.
 *
 * @category Node : Terminal
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 * @see
 * - {@link streamShellCommand}: a lower level way of running a shell command that allows instant reactions to shell events.
 */
export async function runShellCommand(
    command: ShellCommand,
    options: RunShellCommandOptions = {},
): Promise<ShellOutput> {
    return new Promise<ShellOutput>((resolve, reject) => {
        let stdout = '';
        let stderr = '';
        const errors: Error[] = [];

        const shellTarget = streamShellCommand(command, options);

        shellTarget.listen(ShellStdoutEvent, ({detail: chunk}) => {
            if (options.stdoutCallback) {
                void options.stdoutCallback(chunk.toString(), shellTarget.childProcess);
            }
            if (options.hookUpToConsole) {
                process.stdout.write(chunk.toString());
            }
            stdout += String(chunk);
        });
        shellTarget.listen(ShellStderrEvent, ({detail: chunk}) => {
            if (options.stderrCallback) {
                void options.stderrCallback(chunk.toString(), shellTarget.childProcess);
            }
            if (options.hookUpToConsole) {
                process.stderr.write(chunk.toString());
            }
            stderr += String(chunk);
        });
        shellTarget.listen(ShellErrorEvent, ({detail: error}) => {
            errors.push(error);
            if (!options.rejectOnError) {
                return;
            }

            /** Covering edge cases. */
            /* node:coverage disable */
            if (shellTarget.childProcess.connected) {
                shellTarget.childProcess.disconnect();
            }
            if (
                shellTarget.childProcess.exitCode == null &&
                shellTarget.childProcess.signalCode == null &&
                !shellTarget.childProcess.killed
            ) {
                shellTarget.childProcess.kill();
            }
            /* node:coverage enable */

            shellTarget.destroy();

            const rejectionErrorMessage: Error = combineErrors([
                new Error(stderr),
                ...errors,
            ]);
            /** Reject now because the "done" listener won't get fired after killing the process. */
            reject(rejectionErrorMessage);
        });
        shellTarget.listen(ShellDoneEvent, ({detail: {exitCode, exitSignal}}) => {
            shellTarget.destroy();
            resolve({
                error: errors.length ? combineErrors(errors) : undefined,
                stdout,
                stderr,
                exitCode,
                exitSignal,
            });
        });
    });
}

/**
 * Options for {@link logShellOutput}.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export type LogShellOutputOptions = PartialWithUndefined<{
    logger: Logger;
    withLabels: boolean;
    ignoreError: boolean;
}>;

const defaultLogShellOutputOptions: RequiredAndNotNull<LogShellOutputOptions> = {
    ignoreError: false,
    logger: log,
    withLabels: false,
};

/**
 * Log the output of running a shell command. This is useful for quick debugging of shell commands.
 *
 * @category Node : Terminal : Util
 * @category Package : @augment-vir/node
 * @package [`@augment-vir/node`](https://www.npmjs.com/package/@augment-vir/node)
 */
export function logShellOutput(
    shellOutput: PartialWithUndefined<Omit<ShellOutput, 'exitSignal'>>,
    {
        ignoreError = defaultLogShellOutputOptions.ignoreError,
        logger = defaultLogShellOutputOptions.logger,
        withLabels = defaultLogShellOutputOptions.withLabels,
    }: LogShellOutputOptions = defaultLogShellOutputOptions,
) {
    logger.if(withLabels).info('exit code');
    logger.if(shellOutput.exitCode != undefined || withLabels).plain(shellOutput.exitCode || 0);

    logger.if(withLabels).info('stdout');
    logger.if(!!shellOutput.stdout || withLabels).plain(shellOutput.stdout || '');

    logger.if(withLabels).info('stderr');
    logger.if(!!shellOutput.stderr || withLabels).error(shellOutput.stderr || '');

    logger.if(withLabels && !ignoreError).info('error');
    logger.if((!!shellOutput.error || withLabels) && !ignoreError).error(shellOutput.error);
}
