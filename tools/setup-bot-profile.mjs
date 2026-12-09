// Configures @SilkboundBot profile via Bot API: localized name/description/about,
// localized command list, Mini App menu button and webhook.
// English is the default (no language_code). Reads BOT_TOKEN/WEBHOOK_SECRET from .env.
// Usage: node tools/setup-bot-profile.mjs <WEBAPP_URL>
import fs from 'node:fs';

const env = Object.fromEntries(
  fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
);
const TOKEN = env.BOT_TOKEN;
const WEBAPP_URL = process.argv[2] || env.WEBAPP_URL;
if (!TOKEN || !WEBAPP_URL) throw new Error('BOT_TOKEN and WEBAPP_URL are required');

const L = {
  en: {
    description: "🕷️ Silkbound is a cozy night arcade about a weaving spider. Spin a living, springy web with one finger, catch flies and fireflies, stop heavy beetles and defeat the Giant Hornet. 6 spider species, 4 biomes, campaign, daily challenges and a leaderboard with friends. Tap Start to begin the hunt!",
    short: '🕷️ Weave a web, catch insects, beat the boss. A 1–3 minute Telegram game.',
    cmds: ['Start the game', 'Open Silkbound', 'Weekly leaderboard', 'Payment support', 'Terms of purchase'],
    menu: 'Play'
  },
  uk: {
    description: '🕷️ Silkbound — затишна нічна аркада про павука-плетільника. Плети живу пружну павутину одним пальцем, лови мух і світлячків, зупиняй важких хрущів і перемагай Шершня-велетня. 6 видів павуків, 4 локації, кампанія, щоденні випробування та таблиця лідерів серед друзів. Натисни «Старт», щоб почати полювання!',
    short: '🕷️ Плети павутину, лови комах, перемагай боса. Гра в Telegram на 1–3 хвилини.',
    cmds: ['Почати гру', 'Відкрити Silkbound', 'Таблиця лідерів тижня', 'Підтримка платежів', 'Умови покупок']
  },
  es: {
    description: '🕷️ Silkbound es un arcade nocturno sobre una araña tejedora. Teje una telaraña viva y elástica con un dedo, atrapa moscas y luciérnagas, detén a los escarabajos pesados y derrota al Avispón Gigante. 6 especies de arañas, 4 biomas, campaña, retos diarios y ranking con amigos. ¡Pulsa Iniciar para empezar la caza!',
    short: '🕷️ Teje tu telaraña, atrapa insectos, vence al jefe. Juego de 1–3 minutos.',
    cmds: ['Empezar el juego', 'Abrir Silkbound', 'Ranking semanal', 'Soporte de pagos', 'Términos de compra']
  },
  pt: {
    description: '🕷️ Silkbound é um arcade noturno sobre uma aranha tecelã. Teça uma teia viva e elástica com um dedo, capture moscas e vaga-lumes, pare besouros pesados e derrote a Vespa Gigante. 6 espécies de aranhas, 4 biomas, campanha, desafios diários e ranking com amigos. Toque em Iniciar para começar a caçada!',
    short: '🕷️ Teça a teia, capture insetos, vença o chefe. Jogo de 1–3 minutos.',
    cmds: ['Iniciar o jogo', 'Abrir Silkbound', 'Ranking semanal', 'Suporte de pagamentos', 'Termos de compra']
  },
  de: {
    description: '🕷️ Silkbound ist ein gemütliches Nacht-Arcade über eine webende Spinne. Spinne mit einem Finger ein lebendiges, federndes Netz, fange Fliegen und Glühwürmchen, stoppe schwere Käfer und besiege die Riesenhornisse. 6 Spinnenarten, 4 Biome, Kampagne, tägliche Herausforderungen und Bestenliste mit Freunden. Tippe auf Start und beginne die Jagd!',
    short: '🕷️ Webe dein Netz, fange Insekten, besiege den Boss. 1–3 Minuten Spielspaß.',
    cmds: ['Spiel starten', 'Silkbound öffnen', 'Wochen-Bestenliste', 'Zahlungssupport', 'Kaufbedingungen']
  },
  tr: {
    description: '🕷️ Silkbound, ağ ören bir örümcek hakkında sıcak bir gece arcade oyunu. Tek parmakla canlı, esnek bir ağ ör, sinekleri ve ateş böceklerini yakala, ağır böcekleri durdur ve Dev Eşek Arısını yen. 6 örümcek türü, 4 biyom, kampanya, günlük görevler ve arkadaşlarla sıralama. Ava başlamak için Başlat’a dokun!',
    short: '🕷️ Ağını ör, böcekleri yakala, boss’u yen. 1–3 dakikalık Telegram oyunu.',
    cmds: ['Oyunu başlat', 'Silkbound’u aç', 'Haftalık sıralama', 'Ödeme desteği', 'Satın alma koşulları']
  },
  id: {
    description: '🕷️ Silkbound adalah game arcade malam tentang laba-laba penenun. Tenun jaring hidup yang lentur dengan satu jari, tangkap lalat dan kunang-kunang, hentikan kumbang berat, dan kalahkan Tabuhan Raksasa. 6 spesies laba-laba, 4 bioma, kampanye, tantangan harian, dan peringkat bersama teman. Ketuk Mulai untuk berburu!',
    short: '🕷️ Tenun jaring, tangkap serangga, kalahkan bos. Game Telegram 1–3 menit.',
    cmds: ['Mulai permainan', 'Buka Silkbound', 'Peringkat mingguan', 'Bantuan pembayaran', 'Ketentuan pembelian']
  },
  fr: {
    description: '🕷️ Silkbound est un jeu d’arcade nocturne sur une araignée tisseuse. Tissez d’un doigt une toile vivante et élastique, attrapez mouches et lucioles, stoppez les lourds scarabées et battez le Frelon Géant. 6 espèces d’araignées, 4 biomes, campagne, défis quotidiens et classement entre amis. Appuyez sur Démarrer pour lancer la chasse !',
    short: '🕷️ Tissez votre toile, attrapez des insectes, battez le boss. Jeu de 1–3 min.',
    cmds: ['Lancer le jeu', 'Ouvrir Silkbound', 'Classement de la semaine', 'Aide au paiement', 'Conditions d’achat']
  }
};

async function api(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const j = await r.json();
  const tag = `${method}${body.language_code ? ' [' + body.language_code + ']' : ' [default]'}`;
  console.log(j.ok ? `ok   ${tag}` : `FAIL ${tag}: ${j.description}`);
  return j;
}

for (const [lang, t] of Object.entries(L)) {
  const lc = lang === 'en' ? {} : { language_code: lang };
  await api('setMyName', { name: 'Silkbound', ...lc });
  await api('setMyDescription', { description: t.description, ...lc });
  await api('setMyShortDescription', { short_description: t.short, ...lc });
  await api('setMyCommands', {
    commands: [
      { command: 'start', description: t.cmds[0] },
      { command: 'play', description: t.cmds[1] },
      { command: 'top', description: t.cmds[2] },
      { command: 'paysupport', description: t.cmds[3] },
      { command: 'terms', description: t.cmds[4] }
    ],
    ...lc
  });
}
await api('setChatMenuButton', { menu_button: { type: 'web_app', text: L.en.menu, web_app: { url: WEBAPP_URL } } });
await api('setWebhook', {
  url: new URL('/api/webhook', WEBAPP_URL).toString(),
  secret_token: env.WEBHOOK_SECRET,
  allowed_updates: ['message', 'pre_checkout_query', 'subscription'],
  drop_pending_updates: true
});
