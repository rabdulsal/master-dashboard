#!/usr/bin/env node
/**
 * hash-password.mjs — produce a DASHBOARD_PASSWORD_HASH value.
 *
 * Usage (password read from stdin, so it never lands in shell history):
 *   printf %s 'the password' | node scripts/hash-password.mjs
 *
 * Prints one line: scrypt$<salt>$<hash> — paste it into the
 * DASHBOARD_PASSWORD_HASH environment variable. The password itself is
 * never stored anywhere by this tool.
 */
import { hashPassword } from '../src/auth.js';

let data = '';
for await (const chunk of process.stdin) data += chunk;
const password = data.replace(/\r?\n$/, '');
if (!password) {
  console.error('No password received on stdin.');
  process.exit(1);
}
console.log(await hashPassword(password));
