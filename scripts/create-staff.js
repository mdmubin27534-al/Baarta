#!/usr/bin/env node
/**
 * Trusted CLI script to provision Authority or Admin accounts.
 * Usage: node scripts/create-staff.js <authority|admin> "<Full Name>" <email> <password> [district]
 */
const store = require('../lib/store');

const [, , role, name, email, password, district = 'Dhaka'] = process.argv;

if (!['authority', 'admin'].includes(role) || !name || !email || !password || password.length < 6) {
  console.error('Usage: node scripts/create-staff.js <authority|admin> "<Full Name>" <email> <password(>=6)> [district]');
  process.exit(1);
}

if (store.getUserByEmail(email)) {
  console.error(`Error: An account with email "${email}" already exists.`);
  process.exit(1);
}

const user = store.createUser({
  name,
  email,
  district,
  role,
  password
});

console.log(`Created ${user.role} account: ${user.name} <${user.email}> (id: ${user.id})`);
