/* node:coverage disable */
// cspell:words lastexitcode setlocal

/**
 * This script is used to replace `node_modules/.bin` files so that they run with typescript. This
 * is used in dev for packages that are dependencies of the listed packages (in `packagesToFix`),
 * such as `augment-vir` itself.
 *
 * To use this script properly, call it directly in your postinstall script. Like this:
 *
 * ```json
 * {
 *     "scripts": {
 *         "postinstall": "tsx node_modules/@augment-vir/node/src/scripts/fix-ts-bin.script.ts"
 *     }
 * }
 * ```
 */

import {log} from '@augment-vir/common';
import {existsSync} from 'node:fs';
import {chmod, readFile, rm, writeFile} from 'node:fs/promises';
import {join, sep} from 'node:path/posix';

type PackageToFix = {
    packageName: string;
    binName: string;
    scriptPath: string;
    fixImport: boolean;
};

const packagesToFix: ReadonlyArray<Readonly<PackageToFix>> = [
    {
        packageName: 'runstorm',
        binName: 'runstorm',
        scriptPath: join('runstorm', 'src', 'cli', 'cli.script.ts'),
        fixImport: true,
    },
    {
        packageName: 'mono-vir',
        binName: 'mono-vir',
        scriptPath: join('mono-vir', 'src', 'cli', 'cli.script.ts'),
        fixImport: true,
    },
    {
        packageName: 'virmator',
        binName: 'virmator',
        scriptPath: join('virmator', 'src', 'cli.script.ts'),
        fixImport: true,
    },
    {
        packageName: 'prettier',
        binName: 'prettier',
        scriptPath: join('prettier', 'bin', 'prettier.cjs'),
        fixImport: false,
    },
    {
        packageName: '@web/test-runner',
        binName: 'web-test-runner',
        scriptPath: join('@web/test-runner', 'dist', 'bin.js'),
        fixImport: false,
    },
];

function createBinFileContents({scriptPath}: Readonly<Pick<PackageToFix, 'scriptPath'>>): string {
    return [
        '#!/bin/bash',
        '',
        `npx tsx "$(dirname "$(dirname "$(readlink -f "$0")")")${sep}${scriptPath}" "$@"`,
    ].join('\n');
}

/**
 * Used by cmd.exe, which is what npm scripts run in on Windows. `%~dp0` is read inside a `CALL`ed
 * label (like npm's own cmd shims) because it resolves to the current directory instead of the
 * script's directory when the script is invoked by a quoted name, which `npx` does.
 */
function createCmdFileContents({scriptPath}: Readonly<Pick<PackageToFix, 'scriptPath'>>): string {
    return [
        '@ECHO off',
        'GOTO start',
        ':find_dp0',
        'SET dp0=%~dp0',
        'EXIT /b',
        ':start',
        'SETLOCAL',
        'CALL :find_dp0',
        `npx tsx "%dp0%\\..\\${scriptPath.replaceAll(sep, '\\')}" %*`,
        '',
    ].join('\r\n');
}

/** Used by PowerShell on Windows. */
function createPs1FileContents({scriptPath}: Readonly<Pick<PackageToFix, 'scriptPath'>>): string {
    return [
        `npx tsx "$PSScriptRoot/../${scriptPath}" @args`,
        'exit $LASTEXITCODE',
        '',
    ].join('\n');
}

async function replaceFile({filePath, contents}: Readonly<{filePath: string; contents: string}>) {
    /** Remove first so that a symlinked bin file's target isn't written to. */
    await rm(filePath, {
        force: true,
    });
    await writeFile(filePath, contents);
}

async function fixTsBin(packageToFix: Readonly<PackageToFix>) {
    const binFilePath = join(process.cwd(), 'node_modules', '.bin', packageToFix.binName);
    await replaceFile({
        filePath: binFilePath,
        contents: createBinFileContents(packageToFix),
    });
    await chmod(binFilePath, 0o755);
    /** Only replace Windows shims that npm created, so they aren't added on other systems. */
    if (existsSync(`${binFilePath}.cmd`)) {
        await replaceFile({
            filePath: `${binFilePath}.cmd`,
            contents: createCmdFileContents(packageToFix),
        });
    }
    if (existsSync(`${binFilePath}.ps1`)) {
        await replaceFile({
            filePath: `${binFilePath}.ps1`,
            contents: createPs1FileContents(packageToFix),
        });
    }
    await fixPackageJson(packageToFix);
    log.success(`Fixed ${packageToFix.packageName} bin.`);
}

async function fixPackageJson(packageToFix: Readonly<PackageToFix>) {
    if (!packageToFix.fixImport) {
        return;
    }

    const packageJsonPath = join(
        process.cwd(),
        'node_modules',
        packageToFix.packageName,
        'package.json',
    );
    const original = await readFile(packageJsonPath, 'utf8');
    await writeFile(
        packageJsonPath,
        original
            .replace('"main": "dist/index.js"', '"main": "src/index.ts"')
            .replace('"module": "dist/index.js"', '"module": "src/index.ts"'),
    );
}

await Promise.all(packagesToFix.map(async (packageToFix) => await fixTsBin(packageToFix)));
