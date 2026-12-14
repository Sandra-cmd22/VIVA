import { generateVAPIDKeys } from "web-push";

const keys = generateVAPIDKeys();
console.log("Adicione ao backend/.env:\n");
console.log(`VAPID_PUBLIC_KEY="${keys.publicKey}"`);
console.log(`VAPID_PRIVATE_KEY="${keys.privateKey}"`);
console.log(`VAPID_SUBJECT="mailto:contato@viva.local"`);