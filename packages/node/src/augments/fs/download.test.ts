import {assert} from '@augment-vir/assert';
import {describe, it} from '@augment-vir/test';
import {readFile, rm} from 'node:fs/promises';
import {createServer, type Server} from 'node:http';
import {type AddressInfo} from 'node:net';
import {join} from 'node:path';
import {testFilesDir} from '../../file-paths.mock.js';
import {downloadFile} from './download.js';

const servedHtml = '<!DOCTYPE html><html><body>downloaded</body></html>';

/** Serves `servedHtml` at `/index.html` and a 404 everywhere else, on a random local port. */
async function withLocalServer(callback: (baseUrl: string) => Promise<void>) {
    const server: Server = createServer((request, response) => {
        if (request.url === '/index.html') {
            response.writeHead(200, {
                'content-type': 'text/html',
            });
            response.end(servedHtml);
        } else {
            response.writeHead(404);
            response.end();
        }
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    try {
        const {port} = server.address() as AddressInfo;
        await callback(`http://127.0.0.1:${port}`);
    } finally {
        await new Promise<void>((resolve, reject) => {
            return server.close((error) => (error ? reject(error) : resolve()));
        });
    }
}

describe(downloadFile.name, () => {
    it('downloads a file', async () => {
        const outputPath = join(testFilesDir, 'downloaded.html');
        try {
            await withLocalServer(async (baseUrl) => {
                await downloadFile({
                    url: `${baseUrl}/index.html`,
                    writePath: outputPath,
                });
            });
            assert.strictEquals((await readFile(outputPath)).toString(), servedHtml);
        } finally {
            await rm(outputPath, {
                force: true,
            });
        }
    });
    it('fails on an invalid file', async () => {
        const outputPath = join(testFilesDir, 'downloaded.html');
        try {
            await withLocalServer(async (baseUrl) => {
                await assert.throws(
                    downloadFile({
                        url: `${baseUrl}/invalid.html`,
                        writePath: outputPath,
                    }),
                );
            });
        } finally {
            await rm(outputPath, {
                force: true,
            });
        }
    });
});
