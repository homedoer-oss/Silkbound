// Sets @SilkboundBot profile photo via Bot API setMyProfilePhoto. Usage: node tools/set-bot-photo.mjs <image.png|jpg>
import fs from 'node:fs';
const token = fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').match(/^BOT_TOKEN=(.*)$/m)[1].trim();
const file = process.argv[2] || 'branding/avatar-640.png';
const form = new FormData();
form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://avatar' }));
form.append('avatar', new Blob([fs.readFileSync(file)], { type: file.endsWith('.png') ? 'image/png' : 'image/jpeg' }), 'avatar' + file.slice(file.lastIndexOf('.')));
const r = await fetch(`https://api.telegram.org/bot${token}/setMyProfilePhoto`, { method: 'POST', body: form });
console.log(await r.json());
