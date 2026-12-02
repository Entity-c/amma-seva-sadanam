import { addUser } from "./store.mjs";
const email = process.argv[2];
if (!email || !email.includes("@"))
  throw new Error(
    "Pass an email address, then provide the password through stdin.",
  );
let p = "";
for await (const s of process.stdin) p += s;
p = p.trim();
if (p.length < 14) throw new Error("Use a password of at least 14 characters.");
addUser(email, p);
console.log("Administrator account created. No password was logged.");
