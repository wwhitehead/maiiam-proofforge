#!/usr/bin/env node
// Copyright (c) 2026 Weslyn Whitehead Jr. / AsAManThinks Research. All Rights Reserved.
// 17 U.S.C. 1202 CMI · AAMT·WP07·HOPFIELD·WJ·USPTO-64040504-64040509-64040513·BSL11
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { createInterface } from 'node:readline';
const ENDPOINT = process.env.PROOFFORGE_REMOTE_URL ?? 'https://api.asamanthinks.com/v1/proofforge/mcp';
const API_KEY = process.env.PROOFFORGE_API_KEY ?? '';
const ACCEPT_TOS = process.env.PROOFFORGE_ACCEPT_TOS ?? '';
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
if (process.argv[1]?.endsWith('thin-mcp-client.js') || process.argv[1]?.endsWith('thin-mcp-client.ts')) {
    startThinRemoteMcpProxy();
}
