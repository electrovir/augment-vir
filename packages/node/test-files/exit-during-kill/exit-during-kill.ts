import {execFileSync} from 'node:child_process';
import {writeSync} from 'node:fs';
import {runShellCommand} from '../../src/augments/terminal/shell.js';

/**
 * Aborts a running command and then exits once the kill has stopped the command's child process,
 * which is before the kill has killed anything. Prints the process ids of the command and of its
 * child process.
 */
const abortController = new AbortController();

void runShellCommand('sleep 5 & echo $!; wait', {
    signal: abortController.signal,
    stdoutCallback(stdout, childProcess) {
        function exitOnceStopped() {
            if (
                execFileSync('ps', [
                    '-o',
                    'stat=',
                    '-p',
                    stdout.trim(),
                ])
                    .toString()
                    .startsWith('T')
            ) {
                /** Written synchronously so that it is not lost to the `process.exit` below. */
                writeSync(process.stdout.fd, `${childProcess.pid}\n${stdout}`);
                process.exit(0);
            }
            setImmediate(exitOnceStopped);
        }

        abortController.abort();
        exitOnceStopped();
    },
});
