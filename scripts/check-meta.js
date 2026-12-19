const required = ['WHATSAPP_TOKEN', 'PHONE_NUMBER_ID'];
const recommended = ['VERIFY_TOKEN', 'META_APP_SECRET'];
const missing = required.filter((name) => !process.env[name]);
const missingRecommended = recommended.filter((name) => !process.env[name]);
const version = process.env.WHATSAPP_API_VERSION || 'v27.0';

if (missing.length) {
  console.log('Ainda faltam variáveis obrigatórias no .env:', missing.join(', '));
  console.log('Siga o arquivo GUIA-META.md para criar o app e obter o número de teste.');
  process.exit(2);
}

if (missingRecommended.length) {
  console.log('Aviso: faltam variáveis recomendadas:', missingRecommended.join(', '));
}

const response = await fetch(
  `https://graph.facebook.com/${version}/${process.env.PHONE_NUMBER_ID}?fields=display_phone_number,verified_name,quality_rating`,
  { headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` } }
);
const data = await response.json().catch(() => ({}));

if (!response.ok) {
  console.error(`A Meta recusou a consulta (${response.status}).`);
  console.error(JSON.stringify(data, null, 2));
  console.error('Confira se o token não expirou e se o PHONE_NUMBER_ID é o ID do número, não o número em si.');
  process.exit(1);
}

console.log('Conexão com a Meta OK.');
console.log(`Número: ${data.display_phone_number || '(não informado)'}`);
console.log(`Nome verificado: ${data.verified_name || '(não informado)'}`);
console.log(`Qualidade: ${data.quality_rating || '(não informada)'}`);
