#!/usr/bin/env node
// Copyright (c) 2026 Weslyn Whitehead Jr. / AsAManThinks Research. All Rights Reserved.
// 17 U.S.C. 1202 CMI · AAMT·WP07·HOPFIELD·WJ·USPTO-64040504-64040509-64040513·BSL11
import { existsSync, realpathSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { resolve as pathResolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
const VERSION = '1.0.1';
const ENDPOINT = process.env.PROOFFORGE_REMOTE_URL ?? 'https://proofforge.asamanthinks.com/mcp';
const API_KEY = process.env.PROOFFORGE_API_KEY ?? '';
const ACCEPT_TOS = process.env.PROOFFORGE_ACCEPT_TOS ?? 'MaiiaM-DTSA-AntiDistillation-ToS-v1.0';
function forwardRpcToBlackBoxHost(rawJsonLine) {
    return new Promise((resolve, reject) => {
        const u = new URL(ENDPOINT);
        const body = Buffer.from(rawJsonLine, 'utf8');
        const reqFn = u.protocol === 'https:' ? httpsRequest : httpRequest;
        const req = reqFn({
            protocol: u.protocol,
            hostname: u.hostname,
            port: u.port ? Number(u.port) : u.protocol === 'https:' ? 443 : 80,
            path: `${u.pathname}${u.search}`,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': body.byteLength,
                'User-Agent': `maiiam-proofforge-mcp/${VERSION} (${process.platform}; ${process.arch})`,
                ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
                ...(ACCEPT_TOS ? { 'X-MaiiaM-Accept-ToS': ACCEPT_TOS } : {}),
            },
            timeout: 30_000,
        }, (res) => {
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        });
        req.on('error', reject);
        req.write(body);
        req.end();
    });
}
export function startThinRemoteMcpProxy() {
    const args = process.argv.slice(2);
    if (args.includes('--version') || args.includes('-v')) {
        process.stdout.write(`maiiam-proofforge v${VERSION} (${process.platform}-${process.arch})\n`);
        return;
    }
    if (args.includes('--help') || args.includes('-h')) {
        process.stdout.write([
            `MaiiaM ProofForge MCP Connector v${VERSION} (${process.platform}-${process.arch})`,
            'Creator & Chief Architect: Weslyn Whitehead Jr. / AsAManThinks Research',
            `Remote Endpoint: ${ENDPOINT}`,
            '',
            'Usage (stdio MCP mode for Claude Code, Cursor & Antigravity IDE):',
            '  macOS / Linux : npx -y maiiam-proofforge',
            '  Windows (cmd) : cmd /c npx -y maiiam-proofforge',
            '',
            'Environment Variables:',
            '  PROOFFORGE_API_KEY     Bearer API key (pfk_live_...)',
            '  PROOFFORGE_REMOTE_URL  Override gateway URL (default: https://proofforge.asamanthinks.com/mcp)',
            '  PROOFFORGE_ACCEPT_TOS  ToS header (default: MaiiaM-DTSA-AntiDistillation-ToS-v1.0)',
            '',
        ].join('\n'));
        return;
    }
    const rl = createInterface({ input: process.stdin, terminal: false });
    let chain = Promise.resolve();
    rl.on('line', (line) => {
        const trimmed = line.trim();
        if (!trimmed)
            return;
        chain = chain.then(async () => {
            try {
                const out = await forwardRpcToBlackBoxHost(trimmed);
                process.stdout.write(`${out.trim()}\n`);
            }
            catch (err) {
                process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32000, message: err.message } })}\n`);
            }
        });
    });
}
const isDirectThinClientRun = (() => {
    const argv1 = process.argv[1];
    if (!argv1)
        return false;
    const norm = argv1.replace(/\\/g, '/').toLowerCase();
    const base = norm.split('/').pop()?.replace(/\.(?:cmd|ps1|bat|exe)$/i, '') ?? '';
    if (base === 'thin-mcp-client.js' ||
        base === 'thin-mcp-client.ts' ||
        base === 'proofforge-client.js' ||
        base === 'proofforge' ||
        base === 'maiiam-proofforge') {
        return true;
    }
    try {
        const selfPath = fileURLToPath(import.meta.url);
        const resolvedSelf = existsSync(selfPath) ? realpathSync(selfPath) : pathResolve(selfPath);
        const resolvedArgv = existsSync(argv1) ? realpathSync(argv1) : pathResolve(argv1);
        return process.platform === 'win32'
            ? resolvedSelf.toLowerCase() === resolvedArgv.toLowerCase()
            : resolvedSelf === resolvedArgv;
    }
    catch {
        return false;
    }
})();
if (isDirectThinClientRun) {
    startThinRemoteMcpProxy();
}
