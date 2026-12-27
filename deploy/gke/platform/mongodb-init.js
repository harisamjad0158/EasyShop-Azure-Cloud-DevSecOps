// Starts the replica set and creates the users. Safe to run again.
//   mongosh --quiet --norc "mongodb://127.0.0.1:27017/?directConnection=true" /bootstrap/mongodb-init.js
const fs = require('node:fs');
const secret = (name) => fs.readFileSync(`/mnt/secrets/${name}`, 'utf8').trim();
const admin = db.getSiblingDB('admin');
const shop = db.getSiblingDB('easyshop');
const login = () => {
  try { return admin.auth('root', secret('root-password')).ok === 1; } catch { return false; }
};

let loggedIn = login();
if (!loggedIn) {
  // Before the first user exists, MongoDB allows this from inside the pod only.
  try {
    rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: process.env.MONGODB_MEMBER }] });
  } catch (error) {
    if (error.codeName !== 'AlreadyInitialized') throw error;
  }
}
for (let i = 0; i < 60 && !db.hello().isWritablePrimary; i += 1) sleep(1000);
if (!db.hello().isWritablePrimary) throw new Error('No primary after 60 seconds');

if (!loggedIn) loggedIn = login();
if (!loggedIn) {
  admin.createUser({ user: 'root', pwd: secret('root-password'), roles: ['root'] });
  if (!login()) throw new Error('The root login failed');
}

const app = { pwd: secret('app-password'), roles: [{ role: 'readWrite', db: 'easyshop' }] };
if (shop.getUser('easyshop')) shop.updateUser('easyshop', app);
else shop.createUser({ user: 'easyshop', ...app });
print('Replica set and users are ready');
