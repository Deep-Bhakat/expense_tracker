const readline = require('readline');
const bcrypt = require('bcryptjs');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question('Enter the password you want to use: ', async password => {
  if (!password || password.length < 10) { console.error('Use a password with at least 10 characters.'); rl.close(); process.exit(1); }
  console.log('\nAdd this value to OWNER_PASSWORD_HASH in your .env file:\n');
  console.log(await bcrypt.hash(password, 12));
  rl.close();
});
